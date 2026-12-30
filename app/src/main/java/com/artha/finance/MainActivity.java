package com.artha.finance;
import android.app.*;
import android.os.*;
import android.content.*;
import android.graphics.Color;
import android.net.Uri;
import android.util.AtomicFile;
import android.webkit.*;
import android.view.*;
import android.widget.*;
import org.json.*;
import java.io.*;
import java.nio.charset.StandardCharsets;

public class MainActivity extends Activity {
    private WebView web;
    private String action="";
    private boolean locked=false, ready=false;
    private final int RESTORE=20, AUTH=21, ENABLE_LOCK=22;
    static AtomicFile dataFile(Context c){return new AtomicFile(new File(c.getFilesDir(),"artha.json"));}
    static String read(Context c) throws IOException{
        AtomicFile f=dataFile(c);
        return f.getBaseFile().exists()?new String(f.readFully(),StandardCharsets.UTF_8):"";
    }
    static void write(Context c,String text)throws IOException {
        AtomicFile f=dataFile(c); FileOutputStream out=f.startWrite();
        try{out.write(text.getBytes(StandardCharsets.UTF_8));f.finishWrite(out);}catch(IOException ex){f.failWrite(out);throw ex;}
    }
    @Override public void onCreate(Bundle state) {
        super.onCreate(state); action=getIntent().getAction();
        getWindow().setStatusBarColor(Color.rgb(24,62,46)); getWindow().setNavigationBarColor(Color.rgb(24,62,46));
        getWindow().getDecorView().setSystemUiVisibility(0);
        locked=getPreferences(0).getBoolean("locked",false);
        if(locked){ TextView lock=new TextView(this);lock.setText("artha.\nUnlock to view your finances");lock.setTextSize(25);lock.setGravity(Gravity.CENTER);setContentView(lock);lock.setOnClickListener(v->authenticate(AUTH));authenticate(AUTH); }
        else initialize();
    }
    private void initialize(){
        if(ready)return;
        ready=true;
        web=new WebView(this);setContentView(web);
        WebSettings s=web.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(false);s.setAllowContentAccess(false);s.setAllowFileAccess(false);s.setAllowFileAccessFromFileURLs(false);s.setAllowUniversalAccessFromFileURLs(false);s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);s.setTextZoom(100);
        web.setBackgroundColor(Color.rgb(24,62,46));
        web.addJavascriptInterface(new Bridge(),"ArthaNative");
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient(){
            @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest request) {
                String url=request.getUrl().toString();
                if(url.startsWith("file:///android_asset/"))return null;
                return new WebResourceResponse("text/plain","UTF-8",new ByteArrayInputStream(new byte[0]));
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest request){return true;}
            @Override public void onPageFinished(WebView v,String url){dispatchAction();}
        });
        web.loadUrl("file:///android_asset/index.html");
    }
    @Override public void onNewIntent(Intent intent){super.onNewIntent(intent);action=intent.getAction();if(ready)dispatchAction();}
    void dispatchAction(){if(web!=null&&action!=null&&action.startsWith("com.artha.finance.")){String a=action.substring(action.lastIndexOf('.')+1);web.evaluateJavascript("window.quickAction("+JSONObject.quote(a)+")",null);action="";}}
    private void authenticate(int req){
        KeyguardManager k=(KeyguardManager)getSystemService(KEYGUARD_SERVICE);
        if(!k.isDeviceSecure()){Toast.makeText(this,"Set a device PIN or screen lock first.",Toast.LENGTH_LONG).show();if(req==AUTH)finish();return;}
        Intent i=k.createConfirmDeviceCredentialIntent("Unlock Artha","Protect your financial information");
        if(i!=null)startActivityForResult(i,req);
    }
    @Override protected void onActivityResult(int code,int result,Intent data){
        super.onActivityResult(code,result,data);
        if(code==AUTH){if(result==RESULT_OK)initialize();else finish();}
        if(code==ENABLE_LOCK && result==RESULT_OK){getPreferences(0).edit().putBoolean("locked",true).apply();locked=true;getSharedPreferences("widget",0).edit().putBoolean("locked",true).apply();BudgetWidget.refresh(this);web.evaluateJavascript("window.lockChanged(true)",null);}
        if(code==RESTORE && result==RESULT_OK && data!=null && data.getData()!=null){
            try(InputStream in=getContentResolver().openInputStream(data.getData())){
                ByteArrayOutputStream out=new ByteArrayOutputStream();byte[] b=new byte[8192];int n;while((n=in.read(b))>=0){out.write(b,0,n);if(out.size()>15_000_000)throw new IOException("Backup too large");}
                String raw=out.toString("UTF-8");web.evaluateJavascript("window.receiveBackup("+JSONObject.quote(raw)+")",null);
            }catch(Exception ex){Toast.makeText(this,"Could not read backup",Toast.LENGTH_LONG).show();}
        }
    }
    @Override public void onBackPressed(){ if(web!=null)web.evaluateJavascript("window.handleBack()",r->{if("false".equals(r))finish();});else finish(); }
    class Bridge {
        @JavascriptInterface public String load(){try{return read(MainActivity.this);}catch(Exception e){return "!ERROR!";}}
        @JavascriptInterface public boolean save(String text,String daily){
            try{new JSONObject(text);write(MainActivity.this,text);getSharedPreferences("widget",0).edit().putString("daily",daily).apply();runOnUiThread(()->BudgetWidget.refresh(MainActivity.this));return true;}catch(Exception e){return false;}
        }
        @JavascriptInterface public void share(String format,String payload,String label){runOnUiThread(()->{
            try{ExportFiles.share(MainActivity.this,format,payload,label);}catch(Exception e){Toast.makeText(MainActivity.this,"Export failed: "+e.getMessage(),Toast.LENGTH_LONG).show();}
        });}
        @JavascriptInterface public void restore(){runOnUiThread(()->{
            Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT);i.setType("*/*");i.addCategory(Intent.CATEGORY_OPENABLE);startActivityForResult(i,RESTORE);
        });}
        @JavascriptInterface public boolean isLocked(){return locked;}
        @JavascriptInterface public void setLock(boolean enabled){runOnUiThread(()->{
            if(enabled)authenticate(ENABLE_LOCK);else {locked=false;getPreferences(0).edit().putBoolean("locked",false).apply();getSharedPreferences("widget",0).edit().putBoolean("locked",false).apply();BudgetWidget.refresh(MainActivity.this);web.evaluateJavascript("window.lockChanged(false)",null);}
        });}
        @JavascriptInterface public void close(){runOnUiThread(()->finish());}
    }
}
