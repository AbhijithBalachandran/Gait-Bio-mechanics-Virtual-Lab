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
        String mimeType = call.getString("mimeType", "text/csv");
        if (filename == null || contents(call) == null ||
                (!"text/csv".equals(mimeType) && !"text/html".equals(mimeType) && !"application/json".equals(mimeType))) {
            call.reject("A filename and CSV, HTML or JSON data are required.");
            return;
        }

        Intent picker = new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType(mimeType)
            .putExtra(Intent.EXTRA_TITLE, filename);
        try {
            startActivityForResult(call, picker, "writeFile");
        } catch (ActivityNotFoundException error) {
            call.reject("Android could not open a file picker.", error);
        }
    }

    @ActivityCallback
    private void writeFile(PluginCall call, ActivityResult result) {
        if (call == null) return;

        Intent data = result.getData();
        if (result.getResultCode() != Activity.RESULT_OK || data == null || data.getData() == null) {
            call.resolve(new JSObject().put("saved", false));
            return;
        }

        execute(() -> {
            try (OutputStream file = getContext().getContentResolver().openOutputStream(data.getData(), "wt")) {
                if (file == null) throw new IOException("The selected file could not be opened.");
                file.write(contents(call).getBytes(StandardCharsets.UTF_8));
            } catch (IOException | SecurityException error) {
                call.reject("Android could not save the file to the selected location.", error);
                return;
            }
            call.resolve(new JSObject().put("saved", true));
        });
    }

    private String contents(PluginCall call) {
        return call.getString("content", call.getString("csv"));
    }
}
