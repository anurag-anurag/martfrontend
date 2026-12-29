package com.anuragcodes.suryastore.admin;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override public void onCreate(Bundle savedInstanceState) {
        registerPlugin(AdminSessionVault.class);
        super.onCreate(savedInstanceState);
    }
}
