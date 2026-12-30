package sk.merk.kiosk;

import java.net.URI;

/** Which addresses are menu screens. Plain Java, so it can be tested on the computer (tools/test-address.sh). */
final class Address {
    private Address() { }

    /** True only for screen pages of the menu system: exactly base/location/screen/ ("base" ends with "/"). */
    static boolean isScreen(String base, String url) {
        if (base == null || url == null) return false;
        try {
            URI b = new URI(base), u = new URI(url);
            if (b.getHost() == null || !b.getHost().equalsIgnoreCase(u.getHost())) return false;
            if (!b.getScheme().equalsIgnoreCase(u.getScheme()) || b.getPort() != u.getPort()) return false;
            if (u.getUserInfo() != null) return false;
            String root = b.getPath(), path = u.normalize().getPath();
            if (path == null || !path.startsWith(root)) return false;
            return path.substring(root.length()).matches("[A-Za-z0-9_-]+/[A-Za-z0-9_-]+/?");
        } catch (Exception e) {
            return false;
        }
    }
}
