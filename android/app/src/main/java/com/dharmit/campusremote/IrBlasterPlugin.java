package com.dharmit.campusremote;

import android.content.Context;
import android.hardware.ConsumerIrManager;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONException;

@CapacitorPlugin(name = "IrBlaster")
public class IrBlasterPlugin extends Plugin {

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
        Integer frequency = call.getInt("frequency", 38000);
        JSArray patternArray = call.getArray("pattern");

        if (patternArray == null || patternArray.length() == 0) {
            call.reject("IR pattern array is required");
            return;
        }

        ConsumerIrManager irManager = (ConsumerIrManager)
                getContext().getSystemService(Context.CONSUMER_IR_SERVICE);

        if (irManager == null || !irManager.hasIrEmitter()) {
            call.reject("IR Blaster not available on this device");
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
