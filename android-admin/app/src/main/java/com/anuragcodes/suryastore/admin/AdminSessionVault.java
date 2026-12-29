package com.anuragcodes.suryastore.admin;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

@CapacitorPlugin(name = "AdminSessionVault")
public class AdminSessionVault extends Plugin {
    private static final String ALIAS = "surya-admin-session-key";
    private static final String ENTRY = "staff-session";

    private SharedPreferences preferences() {
        return getContext().getSharedPreferences("admin-vault", Context.MODE_PRIVATE);
    }

    private SecretKey key(boolean create) throws Exception {
        KeyStore store = KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        if (store.containsAlias(ALIAS)) return (SecretKey) store.getKey(ALIAS, null);
        if (!create) throw new IllegalStateException("Session key unavailable");
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        generator.init(new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
        return generator.generateKey();
    }

    @PluginMethod public synchronized void save(PluginCall call) {
        String token = call.getString("token");
        if (token == null || token.length() > 2048 || token.isEmpty()) { call.reject("Invalid session"); return; }
        try {
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, key(true));
            String encrypted = Base64.encodeToString(cipher.getIV(), Base64.NO_WRAP) + "." +
                Base64.encodeToString(cipher.doFinal(token.getBytes(StandardCharsets.UTF_8)), Base64.NO_WRAP);
            if (!preferences().edit().putString(ENTRY, encrypted).commit()) { call.reject("Session could not be saved"); return; }
            call.resolve();
        } catch (Exception error) { call.reject("Session storage unavailable"); }
    }

    @PluginMethod public synchronized void read(PluginCall call) {
        JSObject result = new JSObject();
        String saved = preferences().getString(ENTRY, null);
        if (saved != null) {
            try {
                String[] fields = saved.split("\\.", 2);
                Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
                cipher.init(Cipher.DECRYPT_MODE, key(false), new GCMParameterSpec(128, Base64.decode(fields[0], Base64.NO_WRAP)));
                result.put("token", new String(cipher.doFinal(Base64.decode(fields[1], Base64.NO_WRAP)), StandardCharsets.UTF_8));
            } catch (Exception error) { preferences().edit().remove(ENTRY).commit(); }
        }
        call.resolve(result);
    }

    @PluginMethod public synchronized void clear(PluginCall call) {
        if (!preferences().edit().remove(ENTRY).commit()) { call.reject("Session could not be cleared"); return; }
        call.resolve();
    }
}
