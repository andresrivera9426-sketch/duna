package co.duna.app;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;

import androidx.core.app.NotificationManagerCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import org.json.JSONObject;

/** Puente JS ↔ Android de DUNA: registro de notificaciones, permisos, claves de vista previa y compartir. */
@CapacitorPlugin(name = "DunaNative", permissions = {
        @Permission(alias = "notifications", strings = {Manifest.permission.POST_NOTIFICATIONS})
})
public class DunaNativePlugin extends Plugin {
    private static DunaNativePlugin inst;
    static JSObject pendingShare;
    static String pendingChat, pendingCall;

    @Override public void load() { inst = this; Notifier.channels(getContext()); }

    static boolean pendingAnswer = false;
    static void emitOpen(String chat, String call) { emitOpen(chat, call, false); }
    static void emitOpen(String chat, String call, boolean answer) {
        pendingChat = chat; pendingCall = call; pendingAnswer = answer;
        if (inst != null && chat != null) {
            JSObject o = new JSObject(); o.put("chat", chat); if (call != null) o.put("call", call); if (answer) o.put("answer", true);
            inst.notifyListeners("open", o, true);
        }
    }
    static void emitShare(JSObject s) {
        pendingShare = s;
        if (inst != null) inst.notifyListeners("share", new JSObject(), true);
    }
    static void emitMediaStop() { if (inst != null) inst.notifyListeners("mediaStop", new JSObject(), false); }
    /** DUNA Radio: mantiene la app viva en segundo plano mientras suena (servicio en primer plano mediaPlayback). */
    @PluginMethod public void mediaStart(PluginCall call) {
        try { MediaService.start(getContext(), call.getString("title", "DUNA Radio"), call.getString("sub", "En vivo")); call.resolve(); }
        catch (Exception e) { call.reject("No se pudo iniciar la radio en segundo plano"); }
    }
    @PluginMethod public void mediaStop(PluginCall call) { MediaService.stop(getContext()); call.resolve(); }
    static void emitToken(String token) {
        if (inst != null) { JSObject o = new JSObject(); o.put("token", token); inst.notifyListeners("fcmToken", o, true); }
    }

    private boolean notifGranted() { return NotificationManagerCompat.from(getContext()).areNotificationsEnabled(); }
    private boolean batteryExempt() {
        if (Build.VERSION.SDK_INT < 23) return true;
        PowerManager pm = (PowerManager) getContext().getSystemService(Context.POWER_SERVICE);
        return pm.isIgnoringBatteryOptimizations(getContext().getPackageName());
    }
    // Solo FCM cuando hay token y el servidor ya puede enviar por FCM; si no, sigue la conexión propia
    private boolean useFcm() { return BuildConfig.HAS_FCM && Store.p(getContext()).getBoolean("fcm_ready", false) && Store.p(getContext()).getString("fcm_token", null) != null; }

    @PluginMethod public void info(PluginCall call) {
        JSObject o = new JSObject();
        o.put("hasFcm", BuildConfig.HAS_FCM);
        o.put("fcm", useFcm());
        o.put("notifications", notifGranted());
        o.put("battery", batteryExempt());
        o.put("registered", Store.registered(getContext()));
        o.put("service", PushService.running);
        o.put("connected", PushService.connected);
        o.put("sdk", Build.VERSION.SDK_INT);
        o.put("version", BuildConfig.VERSION_NAME);
        o.put("brand", Build.MANUFACTURER == null ? "" : Build.MANUFACTURER.toLowerCase(java.util.Locale.ROOT));
        o.put("reply", Store.reply(getContext()) != null);
        call.resolve(o);
    }

    /** Guarda topic + clave del dispositivo y arranca la vía activa (FCM o conexión propia). */
    @PluginMethod public void register(PluginCall call) {
        String url = call.getString("url"), apikey = call.getString("apikey"), topic = call.getString("topic"), key = call.getString("key"), uid = call.getString("uid");
        if (url == null || apikey == null || topic == null || key == null) { call.reject("faltan datos"); return; }
        Store.save(getContext(), url, apikey, topic, key, uid);
        Store.setReply(getContext(), call.getString("reply"));
        Store.p(getContext()).edit().putBoolean("fcm_ready", Boolean.TRUE.equals(call.getBoolean("fcmReady", false))).apply();
        applyMode();
        call.resolve();
    }
    private void applyMode() {
        if (!Store.registered(getContext())) return;
        if (useFcm()) PushService.stop(getContext()); else PushService.start(getContext());
    }

    @PluginMethod public void fcmToken(PluginCall call) {
        if (!BuildConfig.HAS_FCM) { call.resolve(new JSObject()); return; }
        try {
            com.google.firebase.messaging.FirebaseMessaging.getInstance().getToken().addOnCompleteListener(t -> {
                JSObject o = new JSObject();
                if (t.isSuccessful() && t.getResult() != null) {
                    Store.p(getContext()).edit().putString("fcm_token", t.getResult()).apply();
                    o.put("token", t.getResult());
                } else o.put("error", t.getException() != null ? t.getException().getMessage() : "sin token");
                applyMode();
                call.resolve(o);
            });
        } catch (Exception e) { JSObject o = new JSObject(); o.put("error", e.getMessage()); call.resolve(o); }
    }

    @PluginMethod public void unregister(PluginCall call) {
        PushService.stop(getContext());
        Store.clear(getContext());
        NotificationManagerCompat.from(getContext()).cancelAll();
        if (BuildConfig.HAS_FCM) { try { com.google.firebase.messaging.FirebaseMessaging.getInstance().deleteToken(); } catch (Exception ignored) { } }
        call.resolve();
    }

    @PluginMethod public void setChatKeys(PluginCall call) {
        JSObject keys = call.getObject("keys", new JSObject());
        Store.setChatKeys(getContext(), keys, Boolean.TRUE.equals(call.getBoolean("preview", true)));
        call.resolve();
    }

    @PluginMethod public void requestNotifications(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 33 && getPermissionState("notifications") != PermissionState.GRANTED) {
            requestPermissionForAlias("notifications", call, "notifPermCb");
        } else {
            if (!notifGranted()) openNotifSettings();
            JSObject o = new JSObject(); o.put("granted", notifGranted()); call.resolve(o);
        }
    }
    @PermissionCallback private void notifPermCb(PluginCall call) {
        JSObject o = new JSObject(); o.put("granted", notifGranted()); call.resolve(o);
    }
    private void openNotifSettings() {
        Intent i = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getContext().getPackageName());
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try { getContext().startActivity(i); } catch (Exception ignored) { }
    }
    /** Descarga una APK nueva de DUNA con el gestor de descargas de Android (notificación → tocar para instalar). Solo https. */
    @PluginMethod public void downloadApk(PluginCall call) {
        String url = call.getString("url"), name = call.getString("name", "DUNA.apk");
        if (url == null || !url.startsWith("https://")) { call.reject("url inválida"); return; }
        name = name.replaceAll("[^A-Za-z0-9._-]", "_");
        try {
            android.app.DownloadManager dm = (android.app.DownloadManager) getContext().getSystemService(Context.DOWNLOAD_SERVICE);
            android.app.DownloadManager.Request r = new android.app.DownloadManager.Request(Uri.parse(url))
                .setTitle("DUNA " + call.getString("version", "")).setDescription("Nueva versión de la app DUNA")
                .setMimeType("application/vnd.android.package-archive")
                .setNotificationVisibility(android.app.DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                .setDestinationInExternalPublicDir(android.os.Environment.DIRECTORY_DOWNLOADS, name);
            long id = dm.enqueue(r);
            JSObject o = new JSObject(); o.put("id", id); o.put("via", "downloads"); call.resolve(o);
        } catch (Exception e) {
            try { Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url)); i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); getContext().startActivity(i); JSObject o = new JSObject(); o.put("via", "browser"); call.resolve(o); }
            catch (Exception e2) { call.reject(e2.getMessage()); }
        }
    }
    @PluginMethod public void openSettings(PluginCall call) { openNotifSettings(); call.resolve(); }

    /** Pide no restringir la batería (necesario solo para la vía propia sin FCM). */
    @PluginMethod public void requestBattery(PluginCall call) {
        if (!batteryExempt() && Build.VERSION.SDK_INT >= 23) {
            Intent i = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + getContext().getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            try { getContext().startActivity(i); } catch (Exception e) { call.reject(e.getMessage()); return; }
        }
        call.resolve();
    }

    /** Abre la pantalla de "inicio automático"/"apps protegidas" del fabricante (Xiaomi, Huawei, Oppo, Vivo, Samsung…). */
    @PluginMethod public void openAutostart(PluginCall call) {
        String[][] comps = {
            {"com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity"},
            {"com.huawei.systemmanager", "com.huawei.systemmanager.startupmgr.ui.StartupNormalAppListActivity"},
            {"com.huawei.systemmanager", "com.huawei.systemmanager.optimize.process.ProtectActivity"},
            {"com.coloros.safecenter", "com.coloros.safecenter.permission.startup.StartupAppListActivity"},
            {"com.oppo.safe", "com.oppo.safe.permission.startup.StartupAppListActivity"},
            {"com.vivo.permissionmanager", "com.vivo.permissionmanager.activity.BgStartUpManagerActivity"},
            {"com.iqoo.secure", "com.iqoo.secure.ui.phoneoptimize.BgStartUpManager"},
            {"com.samsung.android.lool", "com.samsung.android.sm.battery.ui.BatteryActivity"},
            {"com.samsung.android.lool", "com.samsung.android.sm.ui.battery.BatteryActivity"},
            {"com.asus.mobilemanager", "com.asus.mobilemanager.autostart.AutoStartActivity"},
            {"com.letv.android.letvsafe", "com.letv.android.letvsafe.AutobootManageActivity"},
        };
        for (String[] cpt : comps) {
            try {
                Intent i = new Intent().setComponent(new android.content.ComponentName(cpt[0], cpt[1])).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                if (i.resolveActivityInfo(getContext().getPackageManager(), 0) != null) {
                    getContext().startActivity(i);
                    JSObject o = new JSObject(); o.put("opened", cpt[0]); call.resolve(o); return;
                }
            } catch (Exception ignored) { }
        }
        try {
            Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getContext().getPackageName())).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
        } catch (Exception ignored) { }
        JSObject o = new JSObject(); o.put("opened", "app_details"); call.resolve(o);
    }

    @PluginMethod public void clearChat(PluginCall call) {
        String chat = call.getString("chat");
        if (chat != null) Notifier.clearChat(getContext(), chat);
        call.resolve();
    }
    @PluginMethod public void testNotification(PluginCall call) { Notifier.test(getContext()); call.resolve(); }

    @PluginMethod public void takeOpen(PluginCall call) {
        JSObject o = new JSObject();
        if (pendingChat != null) { o.put("chat", pendingChat); if (pendingCall != null) o.put("call", pendingCall); if (pendingAnswer) o.put("answer", true); }
        pendingChat = null; pendingCall = null; pendingAnswer = false;
        call.resolve(o);
    }
    @PluginMethod public void takeShare(PluginCall call) {
        JSObject o = pendingShare != null ? pendingShare : new JSObject();
        pendingShare = null;
        call.resolve(o);
    }

    static JSONObject unused() { return null; }
}
