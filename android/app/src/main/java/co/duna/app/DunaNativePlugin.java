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

    @Override public void load() {
        inst = this; Notifier.channels(getContext());
        // Cualquier descarga que pida la WebView (enlace con Content-Disposition: attachment, .apk…) va al gestor de descargas de Android
        try {
            getActivity().runOnUiThread(() -> getBridge().getWebView().setDownloadListener((url, ua, cd, mime, len) -> {
                if (url == null || !url.startsWith("https://")) return;
                String name = android.webkit.URLUtil.guessFileName(url, cd, mime);
                try { startDownload(url, name, mime, true); } catch (Exception ignored) { }
            }));
        } catch (Exception ignored) { }
    }

    // ===== Descargas e instalación de APK (1.0.10) =====
    static final String APK_MIME = "application/vnd.android.package-archive";
    private final android.os.Handler dlH = new android.os.Handler(android.os.Looper.getMainLooper());
    private java.io.File pendingInstall;

    @PluginMethod public void downloadFile(PluginCall call) {
        String url = call.getString("url");
        if (url == null || !url.startsWith("https://")) { call.reject("url inválida"); return; }
        try {
            long id = startDownload(url, call.getString("name"), call.getString("mime"), call.getBoolean("install", true));
            JSObject o = new JSObject(); o.put("id", id); call.resolve(o);
        } catch (Exception e) { call.reject(e.getMessage()); }
    }
    private long startDownload(String url, String name, String mime, boolean install) {
        if (name == null || name.isEmpty()) name = android.webkit.URLUtil.guessFileName(url, null, mime);
        name = name.replaceAll("[\\/:*?\"<>|\\p{Cntrl}]", "_");
        if (name.length() > 120) name = name.substring(name.length() - 120);
        boolean apk = name.toLowerCase(java.util.Locale.ROOT).endsWith(".apk") || APK_MIME.equals(mime);
        if (apk) { mime = APK_MIME; if (!name.toLowerCase(java.util.Locale.ROOT).endsWith(".apk")) name = name + ".apk"; }
        android.app.DownloadManager dm = (android.app.DownloadManager) getContext().getSystemService(Context.DOWNLOAD_SERVICE);
        android.app.DownloadManager.Request r = new android.app.DownloadManager.Request(Uri.parse(url))
            .setTitle(name).setDescription(apk ? "App para instalar · DUNA" : "Descarga desde DUNA")
            .setNotificationVisibility(android.app.DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
        if (mime != null && !mime.isEmpty() && !"application/octet-stream".equals(mime)) r.setMimeType(mime);
        String ck = android.webkit.CookieManager.getInstance().getCookie(url); if (ck != null) r.addRequestHeader("Cookie", ck);
        if (apk) {
            java.io.File old = new java.io.File(getContext().getExternalFilesDir(android.os.Environment.DIRECTORY_DOWNLOADS), name);
            if (old.exists()) old.delete();
            r.setDestinationInExternalFilesDir(getContext(), android.os.Environment.DIRECTORY_DOWNLOADS, name);
        } else r.setDestinationInExternalPublicDir(android.os.Environment.DIRECTORY_DOWNLOADS, name);
        long id = dm.enqueue(r);
        poll(dm, id, name, apk && install);
        return id;
    }
    private void poll(android.app.DownloadManager dm, long id, String name, boolean install) {
        dlH.postDelayed(new Runnable() { @Override public void run() {
            JSObject o = new JSObject(); o.put("id", id); o.put("name", name);
            try (android.database.Cursor c = dm.query(new android.app.DownloadManager.Query().setFilterById(id))) {
                if (c == null || !c.moveToFirst()) { o.put("status", "cancelled"); notifyListeners("download", o); return; }
                int st = c.getInt(c.getColumnIndexOrThrow(android.app.DownloadManager.COLUMN_STATUS));
                o.put("done", c.getLong(c.getColumnIndexOrThrow(android.app.DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR)));
                o.put("total", c.getLong(c.getColumnIndexOrThrow(android.app.DownloadManager.COLUMN_TOTAL_SIZE_BYTES)));
                if (st == android.app.DownloadManager.STATUS_SUCCESSFUL) {
                    String local = c.getString(c.getColumnIndexOrThrow(android.app.DownloadManager.COLUMN_LOCAL_URI));
                    o.put("status", "success"); notifyListeners("download", o);
                    if (install && local != null) installApk(new java.io.File(Uri.parse(local).getPath()));
                    return;
                }
                if (st == android.app.DownloadManager.STATUS_FAILED) { o.put("status", "failed"); o.put("reason", c.getInt(c.getColumnIndexOrThrow(android.app.DownloadManager.COLUMN_REASON))); notifyListeners("download", o); return; }
                o.put("status", st == android.app.DownloadManager.STATUS_PAUSED ? "paused" : st == android.app.DownloadManager.STATUS_PENDING ? "pending" : "running");
                notifyListeners("download", o);
            } catch (Exception e) { o.put("status", "failed"); o.put("reason", e.getMessage()); notifyListeners("download", o); return; }
            dlH.postDelayed(this, 400);
        } }, 250);
    }
    private void installApk(java.io.File f) {
        JSObject o = new JSObject(); o.put("name", f.getName());
        if (Build.VERSION.SDK_INT >= 26 && !getContext().getPackageManager().canRequestPackageInstalls()) {
            pendingInstall = f; o.put("status", "permission"); notifyListeners("download", o);
            try { getContext().startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getContext().getPackageName())).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); } catch (Exception ignored) { }
            return;
        }
        try {
            Uri u = androidx.core.content.FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", f);
            Intent i = new Intent(Intent.ACTION_VIEW).setDataAndType(u, APK_MIME).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i); o.put("status", "installer");
        } catch (Exception e) { o.put("status", "failed"); o.put("reason", e.getMessage()); }
        notifyListeners("download", o);
    }
    @Override protected void handleOnResume() {
        super.handleOnResume();
        if (pendingInstall != null && (Build.VERSION.SDK_INT < 26 || getContext().getPackageManager().canRequestPackageInstalls())) { java.io.File f = pendingInstall; pendingInstall = null; installApk(f); }
    }
    @PluginMethod public void openInstallSettings(PluginCall call) {
        try { getContext().startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getContext().getPackageName())).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); call.resolve(); }
        catch (Exception e) { call.reject(e.getMessage()); }
    }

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
        o.put("dl", 2); // 1.0.10+: descargas con progreso e instalador de APK
        o.put("tts", 1); // 1.0.10+: voz del teléfono para IA DUNA (TextToSpeech, una sola voz)
        o.put("canInstall", Build.VERSION.SDK_INT < 26 || getContext().getPackageManager().canRequestPackageInstalls());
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
        try { long id = startDownload(url, name, APK_MIME, true); JSObject o = new JSObject(); o.put("id", id); o.put("via", "downloads"); call.resolve(o); }
        catch (Exception e) {
            try { Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url)); i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); getContext().startActivity(i); JSObject o = new JSObject(); o.put("via", "browser"); call.resolve(o); }
            catch (Exception e2) { call.reject(e2.getMessage()); }
        }
    }
    // DUNA Pay: abre otra app por su paquete (solo los declarados en <queries>); si no está instalada, su ficha en Play Store.
    private static final java.util.Set<String> PAY_PKGS = new java.util.HashSet<>(java.util.Arrays.asList(
        "com.nequi.MobileApp", "com.davivienda.daviplataapp", "co.com.bancolombia.personas.superapp", "com.davivienda.daviviendaapp",
        "co.com.bbva.mb", "com.bancodebogota.bancamovil", "com.nu.production", "co.com.lulobank.production", "com.mercadopago.wallet"));
    @PluginMethod public void openApp(PluginCall call) {
        String pkg = call.getString("package", "");
        if (!PAY_PKGS.contains(pkg)) { call.reject("paquete no permitido"); return; }
        JSObject o = new JSObject();
        try {
            Intent li = getContext().getPackageManager().getLaunchIntentForPackage(pkg);
            if (li != null) { li.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); getContext().startActivity(li); o.put("opened", true); o.put("via", "app"); call.resolve(o); return; }
        } catch (Exception ignored) {}
        try { Intent m = new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=" + pkg)); m.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); getContext().startActivity(m); o.put("opened", false); o.put("via", "market"); call.resolve(o); return; }
        catch (Exception ignored) {}
        try { Intent w = new Intent(Intent.ACTION_VIEW, Uri.parse("https://play.google.com/store/apps/details?id=" + pkg)); w.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); getContext().startActivity(w); o.put("opened", false); o.put("via", "web"); call.resolve(o); }
        catch (Exception e) { call.reject(e.getMessage()); }
    }
    @PluginMethod public void installedApps(PluginCall call) {
        com.getcapacitor.JSArray out = new com.getcapacitor.JSArray();
        android.content.pm.PackageManager pm = getContext().getPackageManager();
        for (String p : PAY_PKGS) { try { if (pm.getLaunchIntentForPackage(p) != null) out.put(p); } catch (Exception ignored) {} }
        JSObject o = new JSObject(); o.put("installed", out); call.resolve(o);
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


    // ===== Voz del teléfono para IA DUNA: un solo TextToSpeech, QUEUE_FLUSH → nunca dos voces a la vez =====
    private android.speech.tts.TextToSpeech tts; private boolean ttsReady = false; private final java.util.List<Runnable> ttsWait = new java.util.ArrayList<>();
    private void withTts(Runnable r) {
        if (ttsReady) { r.run(); return; }
        ttsWait.add(r);
        if (tts != null) return;
        tts = new android.speech.tts.TextToSpeech(getContext().getApplicationContext(), st -> {
            ttsReady = st == android.speech.tts.TextToSpeech.SUCCESS;
            if (ttsReady) tts.setOnUtteranceProgressListener(new android.speech.tts.UtteranceProgressListener() {
                @Override public void onStart(String id) { JSObject o = new JSObject(); o.put("id", id); o.put("state", "start"); notifyListeners("tts", o); }
                @Override public void onDone(String id) { JSObject o = new JSObject(); o.put("id", id); o.put("state", "done"); notifyListeners("tts", o); }
                @Override public void onError(String id) { JSObject o = new JSObject(); o.put("id", id); o.put("state", "error"); notifyListeners("tts", o); }
                @Override public void onStop(String id, boolean interrupted) { JSObject o = new JSObject(); o.put("id", id); o.put("state", "stop"); notifyListeners("tts", o); }
            });
            java.util.List<Runnable> w = new java.util.ArrayList<>(ttsWait); ttsWait.clear();
            for (Runnable x : w) x.run();
        });
    }
    /** Voces en español instaladas: [{name, lang, local, quality}] */
    @PluginMethod public void ttsVoices(PluginCall call) {
        withTts(() -> {
            com.getcapacitor.JSArray arr = new com.getcapacitor.JSArray();
            try { if (ttsReady && tts.getVoices() != null) for (android.speech.tts.Voice v : tts.getVoices()) {
                if (v.getLocale() == null) continue;
                String lg = v.getLocale().getLanguage();
                if (!"es".equals(lg) && !"spa".equals(lg)) continue;
                boolean missing = v.getFeatures() != null && v.getFeatures().contains(android.speech.tts.TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED);
                JSObject o = new JSObject(); o.put("installed", !missing); o.put("name", v.getName()); o.put("lang", v.getLocale().toLanguageTag()); o.put("local", !v.isNetworkConnectionRequired()); o.put("quality", v.getQuality()); arr.put(o);
            } } catch (Exception ignored) {}
            JSObject r = new JSObject(); r.put("ok", ttsReady); r.put("voices", arr); try { r.put("total", tts.getVoices() == null ? -1 : tts.getVoices().size()); r.put("engine", tts.getDefaultEngine()); } catch (Exception ignored) {} call.resolve(r);
        });
    }
    /** Lee un texto con UNA voz fija (name) y tono/velocidad dados. Corta cualquier lectura anterior. */
    @PluginMethod public void speak(PluginCall call) {
        final String text = call.getString("text", ""), name = call.getString("voice", null), lang = call.getString("lang", "es-CO"), id = call.getString("id", "u" + System.currentTimeMillis());
        final float pitch = call.getFloat("pitch", 1f), rate = call.getFloat("rate", 1f);
        withTts(() -> {
            if (!ttsReady) { call.reject("La voz del teléfono no está disponible"); return; }
            try {
                tts.stop();
                android.speech.tts.Voice chosen = null;
                if (name != null && tts.getVoices() != null) for (android.speech.tts.Voice v : tts.getVoices()) if (name.equals(v.getName())) { chosen = v; break; }
                if (chosen != null) tts.setVoice(chosen); else tts.setLanguage(java.util.Locale.forLanguageTag(lang));
                tts.setPitch(pitch); tts.setSpeechRate(rate);
                android.os.Bundle b = new android.os.Bundle();
                int max = android.speech.tts.TextToSpeech.getMaxSpeechInputLength() - 10;
                String t = text.length() > max ? text.substring(0, max) : text;
                tts.speak(t, android.speech.tts.TextToSpeech.QUEUE_FLUSH, b, id);
                JSObject r = new JSObject(); r.put("id", id); r.put("voice", chosen != null ? chosen.getName() : null); call.resolve(r);
            } catch (Exception e) { call.reject(e.getMessage()); }
        });
    }
    @PluginMethod public void stopSpeak(PluginCall call) { if (tts != null && ttsReady) tts.stop(); call.resolve(); }
    @Override protected void handleOnDestroy() { if (tts != null) { tts.shutdown(); tts = null; ttsReady = false; } super.handleOnDestroy(); }

    static JSONObject unused() { return null; }
}
