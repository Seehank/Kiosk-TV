#!/bin/zsh
# Checks the rule which addresses the kiosk may remember as a menu screen.
set -e
cd "${0:A:h:h}"; T=$(mktemp -d); JB=$PWD/.toolchain/jdk/Contents/Home/bin
mkdir -p $T/sk/merk/kiosk; cat > $T/sk/merk/kiosk/T.java <<'J'
package sk.merk.kiosk;
public class T { static int bad;
  static void t(boolean want, String b, String u){ if (Address.isScreen(b,u)!=want){ bad++; System.out.println("WRONG "+b+" "+u); } }
  public static void main(String[] a){
    for (String b : new String[]{"https://menu.example.sk/","https://example.sk/menu/"}) {
      t(true,b,b+"avion/koliba-1/"); t(true,b,b+"avion/fresh/#x"); t(true,b,b+"avion/fresh/?a=1");
      t(false,b,b); t(false,b,b+"?x=1"); t(false,b,b+"#a"); t(false,b,b+"index.php"); t(false,b,b+"other"); t(false,b,b+"other/"); t(false,b,b+"other/index.html"); t(false,b,b+"a/b/c/");
      t(false,b,b+"avion/../other/"); t(false,b,"https://merk.bannet.sk/avi1/"); t(false,b,b.replace("https","http")+"avion/fresh/");
      t(false,b,"file:///android_asset/offline.html"); t(false,b,null); t(false,b,""); t(false,b,b.replace("example.sk","example.sk.evil.sk")+"avion/fresh/");
    }
    t(false,"https://example.sk/menu/","https://example.sk/avi1/");
    System.out.println(bad==0?"addresses OK":bad+" wrong"); System.exit(bad); } }
J
$JB/javac -d $T/out app/src/main/java/sk/merk/kiosk/Address.java $T/sk/merk/kiosk/T.java; $JB/java -cp $T/out sk.merk.kiosk.T
