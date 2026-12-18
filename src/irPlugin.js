import { registerPlugin } from '@capacitor/core';

const IrBlaster = registerPlugin('IrBlaster');

export async function checkIrAvailable() {
  try {
    const res = await IrBlaster.hasIrEmitter();
    return Boolean(res?.available);
  } catch {
    return false;
  }
}

export async function transmitIr(frequency, pattern, frames) {
  return IrBlaster.transmit({ frequency, pattern, frames });
}
