package com.kinetrax.learn;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

@CapacitorPlugin(name = "CsvExport")
public class CsvExportPlugin extends Plugin {
    @PluginMethod
    public void save(PluginCall call) {
        String filename = call.getString("filename");
        if (filename == null || call.getString("csv") == null) {
            call.reject("The filename and CSV data are required.");
            return;
        }

        Intent picker = new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType("text/csv")
            .putExtra(Intent.EXTRA_TITLE, filename);
        try {
            startActivityForResult(call, picker, "writeCsv");
        } catch (ActivityNotFoundException error) {
            call.reject("Android could not open a file picker.", error);
        }
    }

    @ActivityCallback
    private void writeCsv(PluginCall call, ActivityResult result) {
        if (call == null) return;

        Intent data = result.getData();
        if (result.getResultCode() != Activity.RESULT_OK || data == null || data.getData() == null) {
            call.resolve(new JSObject().put("saved", false));
            return;
        }

        execute(() -> {
            try (OutputStream file = getContext().getContentResolver().openOutputStream(data.getData(), "wt")) {
                if (file == null) throw new IOException("The selected file could not be opened.");
                file.write(call.getString("csv").getBytes(StandardCharsets.UTF_8));
            } catch (IOException | SecurityException error) {
                call.reject("Android could not save the CSV to the selected location.", error);
                return;
            }
            call.resolve(new JSObject().put("saved", true));
        });
    }
}
