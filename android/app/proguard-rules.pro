# Project-specific R8/ProGuard rules for the minified release build.
# Capacitor core ships its own consumer rules; the rules below repeat the
# plugin keeps explicitly so the app's own plugin (LinkUpSettingsPlugin,
# registered from MainActivity and called from JS by name) cannot be
# stripped or renamed away from the bridge.

# Capacitor plugins are discovered/invoked reflectively by the bridge.
-keep @com.getcapacitor.annotation.CapacitorPlugin public class * {
    @com.getcapacitor.annotation.PermissionCallback <methods>;
    @com.getcapacitor.annotation.ActivityCallback <methods>;
    @com.getcapacitor.annotation.Permission <methods>;
    @com.getcapacitor.PluginMethod public <methods>;
}
-keep public class * extends com.getcapacitor.Plugin { *; }

# Legacy Capacitor/Cordova plugin annotations, if any plugin still uses them.
-keep @com.getcapacitor.NativePlugin public class * {
    @com.getcapacitor.PluginMethod public <methods>;
}
-keep public class * extends org.apache.cordova.* {
    public <methods>;
    public <fields>;
}

# The app's own native plugin, called from JS as "LinkUpSettings".
-keep class com.linkup.app.LinkUpSettingsPlugin { *; }
-keep class com.linkup.app.MainActivity { *; }

# Keep annotations/signatures the bridge and AndroidX rely on at runtime.
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod

# Preserve line numbers for readable release stack traces.
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile
