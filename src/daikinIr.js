// Daikin ARC484B32 / ARC4xx standard 3-frame IR protocol encoder (38kHz)
// Compatible with ConsumerIrManager.transmit(frequency, pattern[]) in microseconds.

export const DAIKIN_MODES = {
  AUTO: 0x0,
  DRY: 0x2,
  COOL: 0x3,
  HEAT: 0x4,
  FAN: 0x6,
};

export const DAIKIN_FANS = {
  AUTO: 0xA,
  QUIET: 0xB,
  FAN_1: 0x3,
  FAN_2: 0x4,
  FAN_3: 0x5,
  FAN_4: 0x6,
  FAN_5: 0x7,
};

// Timing constants (microseconds) for standard Daikin 38kHz protocol
const HDR_MARK = 3440;
const HDR_SPACE = 1720;
const BIT_MARK = 430;
const ONE_SPACE = 1300;
const ZERO_SPACE = 430;
const FRAME_GAP = 35000;

function checksum(bytes) {
  let sum = 0;
  for (let i = 0; i < bytes.length - 1; i++) {
    sum = (sum + bytes[i]) & 0xFF;
  }
  return sum;
}

function encodeByte(byte, out) {
  // LSB first
  for (let bit = 0; bit < 8; bit++) {
    out.push(BIT_MARK);
    out.push(((byte >> bit) & 1) ? ONE_SPACE : ZERO_SPACE);
  }
}

function encodeFrame(bytes) {
  const out = [HDR_MARK, HDR_SPACE];
  for (let i = 0; i < bytes.length; i++) {
    encodeByte(bytes[i], out);
  }
  // Trailing mark to terminate the final bit space
  out.push(BIT_MARK);
  return out;
}

function toHexString(bytes) {
  return bytes
    .map((b) => b.toString(16).toUpperCase().padStart(2, '0'))
    .join(' ');
}

/**
 * Generates raw microsecond IR timing arrays for Daikin ARC484B32 AC.
 * @param {Object} state
 * @param {boolean} state.power
 * @param {number} state.temp - Celsius (18 to 30)
 * @param {string} state.mode - 'COOL' | 'DRY' | 'FAN' | 'AUTO'
 * @param {string} state.fan - 'AUTO' | 'QUIET' | 'FAN_1' | 'FAN_3' | 'FAN_5'
 * @param {boolean} state.swing - Vertical swing toggle
 * @param {boolean} state.powerful - Powerful mode toggle
 */
export function buildDaikinPattern({
  power = true,
  temp = 24,
  mode = 'COOL',
  fan = 'AUTO',
  swing = false,
  powerful = false,
}) {
  const clampedTemp = Math.max(18, Math.min(30, Math.round(temp)));
  const modeVal = DAIKIN_MODES[mode] ?? DAIKIN_MODES.COOL;
  const fanVal = DAIKIN_FANS[fan] ?? DAIKIN_FANS.AUTO;

  // Frame 1 (8 bytes) - header + comfort cleared (byte 6 = 0x00)
  const frame1 = [0x11, 0xDA, 0x27, 0x00, 0xC5, 0x00, 0x00, 0x00];
  frame1[7] = checksum(frame1);

  // Frame 2 (8 bytes) - fixed header
  const frame2 = [0x11, 0xDA, 0x27, 0x00, 0x42, 0x00, 0x00, 0x00];
  frame2[7] = checksum(frame2);

  // Frame 3 (19 bytes) - full AC state
  const frame3 = new Array(19).fill(0x00);
  frame3[0] = 0x11;
  frame3[1] = 0xDA;
  frame3[2] = 0x27;
  frame3[3] = 0x00;
  frame3[4] = 0x00;

  // Byte 5: Mode (upper nibble) + timer flags (0x08) + Power (bit 0)
  let byte5 = ((modeVal & 0x07) << 4) | 0x08;
  byte5 = power ? (byte5 | 0x01) : (byte5 & ~0x01);
  frame3[5] = byte5;

  // Byte 6: Temperature * 2 (default 25C in FAN mode)
  frame3[6] = mode === 'FAN' ? 0x32 : clampedTemp * 2;

  // Byte 8: Fan speed (upper nibble) + vertical swing (lower nibble: 0xF = on, 0x0 = off)
  frame3[8] = ((fanVal & 0x0F) << 4) | (swing ? 0x0F : 0x00);

  // Byte 13: Powerful mode (bit 0)
  frame3[13] = powerful ? 0x01 : 0x00;

  // Byte 16: Clear Econo / conflicting flags
  frame3[16] = 0x00;

  // Recompute all checksums right before encoding pulses
  frame1[7] = checksum(frame1);
  frame2[7] = checksum(frame2);
  frame3[18] = checksum(frame3);

  const f1Pulses = encodeFrame(frame1);
  const f2Pulses = encodeFrame(frame2);
  const f3Pulses = encodeFrame(frame3);

  // Combined pattern with strict mark/space alternation:
  // each frame ends with BIT_MARK, followed by FRAME_GAP (space), then next HDR_MARK
  const pattern = [
    ...f1Pulses,
    FRAME_GAP,
    ...f2Pulses,
    FRAME_GAP,
    ...f3Pulses,
  ];

  return {
    frequency: 38000,
    pattern,
    frames: [f1Pulses, f2Pulses, f3Pulses],
    frame3Hex: toHexString(frame3),
  };
}
