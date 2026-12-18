package com.dharmit.campusremote;

import android.content.Context;
import android.hardware.ConsumerIrManager;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONArray;
import org.json.JSONException;

@CapacitorPlugin(name = "IrBlaster")
public class IrBlasterPlugin extends Plugin {

    private static final int INTER_FRAME_GAP_MS = 35;

    @PluginMethod
    public void hasIrEmitter(PluginCall call) {
        ConsumerIrManager irManager = (ConsumerIrManager)
                getContext().getSystemService(Context.CONSUMER_IR_SERVICE);
        JSObject ret = new JSObject();
        ret.put("available", irManager != null && irManager.hasIrEmitter());
        call.resolve(ret);
    }

    @PluginMethod
    public void transmit(PluginCall call) {
        final int frequency = call.getInt("frequency", 38000);
        final JSArray framesArray = call.getArray("frames");
        final JSArray patternArray = call.getArray("pattern");

        ConsumerIrManager irManager = (ConsumerIrManager)
                getContext().getSystemService(Context.CONSUMER_IR_SERVICE);

        if (irManager == null || !irManager.hasIrEmitter()) {
            call.reject("IR Blaster not available on this device");
            return;
        }

        if (framesArray != null && framesArray.length() > 0) {
            try {
                final int[][] frames = new int[framesArray.length()][];
                for (int f = 0; f < framesArray.length(); f++) {
                    JSONArray frameJson = framesArray.getJSONArray(f);
                    int[] framePattern = new int[frameJson.length()];
                    for (int i = 0; i < frameJson.length(); i++) {
                        framePattern[i] = frameJson.getInt(i);
                    }
                    frames[f] = framePattern;
                }

                new Thread(() -> {
                    try {
                        for (int f = 0; f < frames.length; f++) {
                            irManager.transmit(frequency, frames[f]);
                            if (f < frames.length - 1) {
                                Thread.sleep(INTER_FRAME_GAP_MS);
                            }
                        }
                        JSObject ret = new JSObject();
                        ret.put("success", true);
                        call.resolve(ret);
                    } catch (InterruptedException e) {
                        Thread.currentThread().interrupt();
                        call.reject("IR transmission interrupted: " + e.getMessage());
                    } catch (Exception e) {
                        call.reject("IR transmission failed: " + e.getMessage());
                    }
                }).start();
                return;
            } catch (JSONException e) {
                call.reject("Invalid frames data: " + e.getMessage());
                return;
            }
        }

        if (patternArray == null || patternArray.length() == 0) {
            call.reject("IR pattern or frames array is required");
            return;
        }

        try {
            int[] pattern = new int[patternArray.length()];
            for (int i = 0; i < patternArray.length(); i++) {
                pattern[i] = patternArray.getInt(i);
            }
            irManager.transmit(frequency, pattern);

            JSObject ret = new JSObject();
            ret.put("success", true);
            call.resolve(ret);
        } catch (JSONException e) {
            call.reject("Invalid pattern data: " + e.getMessage());
        }
    }
}
