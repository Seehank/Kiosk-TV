package sk.merk.kiosk;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.util.Log;

/**
 * Lets the installer pick the menu screen, so nobody has to choose it on the TV with the remote.
 * Only the computer's ADB shell can send it (the receiver needs android.permission.DUMP):
 *   adb shell am broadcast -f 32 -n sk.merk.kiosk/.Screen --es url 'https://<menu address>/avion/fresh/'
 * Without "url" it only answers with the screen chosen now. Answer: data="ok <url>", "none" or "bad address".
 */
public class Screen extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        SharedPreferences prefs = context.getSharedPreferences("kiosk", Context.MODE_PRIVATE);
        String url = intent.getStringExtra("url");
        if (url != null) {
            // Only screen pages of the menu system, like in the picker.
            if (!Address.isScreen(MainActivity.base(prefs), url)) {
                answer("bad address");
                return;
            }
            prefs.edit().putString("url", url).commit();   // on disk before a reboot
            Log.i(MainActivity.TAG, "screen picked from the computer: " + url);
            MainActivity.screenPicked(url);
        }
        String now = prefs.getString("url", null);
        answer(now == null ? "none" : "ok " + now);
    }

    private void answer(String text) {
        if (isOrderedBroadcast()) setResultData(text);
    }
}
