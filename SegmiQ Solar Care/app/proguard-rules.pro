# Retrofit retains its annotated service definitions through consumer rules.
-keepattributes Signature
-keepattributes *Annotation*
-keep class com.segmiq.solarcare.network.**Dto { *; }
