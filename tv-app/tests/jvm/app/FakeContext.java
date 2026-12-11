package com.nikhil.officetv;

import android.content.Context;
import android.content.ContextWrapper;
import android.content.SharedPreferences;

import java.io.File;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;

/**
 * A Context for the JVM tests: its own files folder and in-memory SharedPreferences; no system services (null).
 * Enough for Prefs and CrashLog (tests/jvm/run.sh compiles the app sources against Robolectric's android-all jar).
 */
final class FakeContext extends ContextWrapper {
    final File files;
    final Prefs prefs = new Prefs();

    FakeContext(File files) {
        super(null);
        this.files = files;
    }

    @Override
    public Context getApplicationContext() {
        return this;
    }

    @Override
    public File getFilesDir() {
        return files;
    }

    @Override
    public SharedPreferences getSharedPreferences(String name, int mode) {
        return prefs;
    }

    @Override
    public String getPackageName() {
        return "com.nikhil.officetv";
    }

    @Override
    public Object getSystemService(String name) {
        return null;
    }

    /** SharedPreferences in a map (apply = commit). */
    static final class Prefs implements SharedPreferences {
        final Map<String, Object> map = new HashMap<>();

        @Override
        public synchronized Map<String, ?> getAll() {
            return new HashMap<>(map);
        }

        @Override
        public synchronized String getString(String k, String d) {
            Object v = map.get(k);
            return v instanceof String ? (String) v : d;
        }

        @Override
        @SuppressWarnings("unchecked")
        public synchronized Set<String> getStringSet(String k, Set<String> d) {
            Object v = map.get(k);
            return v instanceof Set ? (Set<String>) v : d;
        }

        @Override
        public synchronized int getInt(String k, int d) {
            Object v = map.get(k);
            return v instanceof Integer ? (Integer) v : d;
        }

        @Override
        public synchronized long getLong(String k, long d) {
            Object v = map.get(k);
            return v instanceof Long ? (Long) v : d;
        }

        @Override
        public synchronized float getFloat(String k, float d) {
            Object v = map.get(k);
            return v instanceof Float ? (Float) v : d;
        }

        @Override
        public synchronized boolean getBoolean(String k, boolean d) {
            Object v = map.get(k);
            return v instanceof Boolean ? (Boolean) v : d;
        }

        @Override
        public synchronized boolean contains(String k) {
            return map.containsKey(k);
        }

        @Override
        public Editor edit() {
            return new Ed();
        }

        @Override
        public void registerOnSharedPreferenceChangeListener(OnSharedPreferenceChangeListener l) {}

        @Override
        public void unregisterOnSharedPreferenceChangeListener(OnSharedPreferenceChangeListener l) {}

        private final class Ed implements Editor {
            private final Map<String, Object> put = new HashMap<>();
            private final Set<String> remove = new HashSet<>();
            private boolean clear;

            @Override
            public Editor putString(String k, String v) {
                put.put(k, v);
                return this;
            }

            @Override
            public Editor putStringSet(String k, Set<String> v) {
                put.put(k, v);
                return this;
            }

            @Override
            public Editor putInt(String k, int v) {
                put.put(k, v);
                return this;
            }

            @Override
            public Editor putLong(String k, long v) {
                put.put(k, v);
                return this;
            }

            @Override
            public Editor putFloat(String k, float v) {
                put.put(k, v);
                return this;
            }

            @Override
            public Editor putBoolean(String k, boolean v) {
                put.put(k, v);
                return this;
            }

            @Override
            public Editor remove(String k) {
                remove.add(k);
                return this;
            }

            @Override
            public Editor clear() {
                clear = true;
                return this;
            }

            @Override
            public boolean commit() {
                synchronized (Prefs.this) {
                    if (clear) map.clear();
                    for (String k : remove) map.remove(k);
                    map.putAll(put);
                }
                return true;
            }

            @Override
            public void apply() {
                commit();
            }
        }
    }
}
