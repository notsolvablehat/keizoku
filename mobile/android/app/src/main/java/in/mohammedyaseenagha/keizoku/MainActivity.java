package in.mohammedyaseenagha.keizoku;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // The app's own native code: the home-screen widget's bridge (mobile/src/widget.ts) and
        // app-quota counting (mobile/src/usage.ts).
        registerPlugin(WidgetBridgePlugin.class);
        registerPlugin(UsageBridgePlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
