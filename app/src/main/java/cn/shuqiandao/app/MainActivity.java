package cn.shuqiandao.app;

import android.app.Activity;
import android.content.*;
import android.content.res.Configuration;
import android.graphics.*;
import android.util.Base64;
import android.net.Uri;
import android.os.*;
import android.util.AtomicFile;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.*;
import org.json.JSONObject;

public final class MainActivity extends Activity {
    private static final String PAGE = "file:///android_asset/index.html";
    private static final int OPEN_HTML=10, OPEN_JSON=11, SAVE=12, PHOTO=13, MAX_FILE=32*1024*1024;
    private WebView web;
    private AtomicFile data, appearance;
    private FrameLayout root;
    private final ExecutorService worker=Executors.newSingleThreadExecutor();
    private volatile String incoming, output;
    private String shareText, shareTitle;
    private boolean ready;

    @Override protected void onCreate(Bundle saved){
        super.onCreate(saved);
        data=new AtomicFile(new File(getFilesDir(),"library-v1.json"));
        appearance=new AtomicFile(new File(getFilesDir(),"appearance.json"));
        root=new FrameLayout(this);
        web=new WebView(this);
        root.addView(web);
        setContentView(root);
        applyBars(Monet.night(this));
        if(Build.VERSION.SDK_INT>=30){
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((v,i)->{
                android.graphics.Insets safe=i.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
                v.setPadding(safe.left,safe.top,safe.right,safe.bottom);
                return WindowInsets.CONSUMED;
            });
            root.requestApplyInsets();
        }
        WebSettings settings=web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setBlockNetworkLoads(true);
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req){
                return !PAGE.equals(req.getUrl().toString());
            }
        });
        web.addJavascriptInterface(new Bridge(),"Isle");
        if(saved==null) receive(getIntent());
        web.loadUrl(PAGE);
        root.postDelayed(()->{
            if(!ready&&!isFinishing()&&!isDestroyed()){
                new android.app.AlertDialog.Builder(this).setTitle("页面加载较慢")
                    .setMessage("请先更新 Android 系统 WebView。书签保存在本机，重新加载不会清除已保存的内容。")
                    .setPositiveButton("重新加载",(dialog,which)->web.reload()).setNegativeButton("等待",null).show();
            }
        },12000);
    }
    private void applyBars(boolean dark){
        Window window=getWindow();
        int bg=Monet.page(this,dark);
        root.setBackgroundColor(bg);
        web.setBackgroundColor(bg);
        window.setStatusBarColor(bg);
        window.setNavigationBarColor(Monet.paper(this,dark));
        if(Build.VERSION.SDK_INT>=30 && window.getInsetsController()!=null){
            int flags=WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS|WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            window.getInsetsController().setSystemBarsAppearance(dark?0:flags,flags);
        }else{
            int flags=View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR|View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            View decor=window.getDecorView();
            decor.setSystemUiVisibility((decor.getSystemUiVisibility()&~flags)|(dark?0:flags));
        }
    }
    @Override public void onConfigurationChanged(Configuration config){
        super.onConfigurationChanged(config);
        if(ready)js("applyTheme()");
    }
    @Override protected void onResume(){
        super.onResume();
        if(ready)js("applyTheme()");
    }
    @Override protected void onNewIntent(Intent intent){
        super.onNewIntent(intent);
        setIntent(intent);
        receive(intent);
    }
    private void receive(Intent intent){
        if(!Intent.ACTION_SEND.equals(intent.getAction()) || !"text/plain".equals(intent.getType())) return;
        CharSequence text=intent.getCharSequenceExtra(Intent.EXTRA_TEXT);
        if(text==null)return;
        shareText=text.toString();
        shareTitle=intent.getStringExtra(Intent.EXTRA_SUBJECT);
        sendPending();
    }
    private void sendPending(){
        if(!ready||shareText==null)return;
        js("shared("+JSONObject.quote(shareText)+","+JSONObject.quote(shareTitle==null?"":shareTitle)+")");
        shareText=null;
    }
    private void js(String code){
        runOnUiThread(()->{if(!isFinishing()&&!isDestroyed())web.evaluateJavascript(code,null);});
    }
    private void message(String msg){ js("toast("+JSONObject.quote(msg)+")"); }
    private void picker(Intent i,int request){
        runOnUiThread(()->{
            try{startActivityForResult(i,request);}
            catch(Exception ex){output=null;message("无法启动系统文件选择器");}
        });
    }
    public final class Bridge{
        @JavascriptInterface public boolean night(){return Monet.night(MainActivity.this);}
        @JavascriptInterface public String palette(boolean dark){return Monet.palette(MainActivity.this,dark);}
        @JavascriptInterface public void bars(boolean dark){runOnUiThread(()->applyBars(dark));}
        @JavascriptInterface public synchronized String appearance(){
            try{return new String(appearance.readFully(),StandardCharsets.UTF_8);}
            catch(IOException ex){return "";}
        }
        @JavascriptInterface public synchronized boolean setAppearance(String settings){
            if(settings.length()>4000000)return false;
            FileOutputStream out=null;
            try{
                out=appearance.startWrite();
                out.write(settings.getBytes(StandardCharsets.UTF_8));
                appearance.finishWrite(out);
                return true;
            }catch(IOException ex){if(out!=null)appearance.failWrite(out);return false;}
        }
        @JavascriptInterface public void pickPhoto(){
            picker(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*"),PHOTO);
        }
        @JavascriptInterface public void ready(){
            runOnUiThread(()->{ready=true;sendPending();});
        }
        @JavascriptInterface public synchronized String readLibrary(){
            try{return new String(data.readFully(),StandardCharsets.UTF_8);}
            catch(FileNotFoundException ex){return data.getBaseFile().exists()?"!":"";}
            catch(IOException ex){return "!";}
        }
        @JavascriptInterface public synchronized boolean writeLibrary(String text){
            FileOutputStream out=null;
            try{
                byte[] bytes=text.getBytes(StandardCharsets.UTF_8);
                if(bytes.length>MAX_FILE)return false;
                out=data.startWrite();
                out.write(bytes);
                out.getFD().sync();
                data.finishWrite(out);
                return true;
            }catch(IOException ex){if(out!=null)data.failWrite(out);return false;}
        }
        @JavascriptInterface public void openLink(String url){
            Uri uri=Uri.parse(url);
            if(!"https".equals(uri.getScheme())&&!"http".equals(uri.getScheme()))return;
            runOnUiThread(()->{
                try{startActivity(new Intent(Intent.ACTION_VIEW,uri).addCategory(Intent.CATEGORY_BROWSABLE));}
                catch(Exception e){message("无法打开此链接，请检查浏览器");}
            });
        }
        @JavascriptInterface public void copy(String url){
            runOnUiThread(()->getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("网址",url)));
        }
        @JavascriptInterface public void share(String title,String url){
            runOnUiThread(()->{
                Intent i=new Intent(Intent.ACTION_SEND).setType("text/plain")
                    .putExtra(Intent.EXTRA_SUBJECT,title).putExtra(Intent.EXTRA_TEXT,title+"\n"+url);
                startActivity(Intent.createChooser(i,"分享链接"));
            });
        }
        @JavascriptInterface public void pick(String kind){
            Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
            picker(i,"json".equals(kind)?OPEN_JSON:OPEN_HTML);
        }
        @JavascriptInterface public void save(String name,String text){
            output=text;
            Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
              .setType(name.endsWith(".json")?"application/json":"text/html").putExtra(Intent.EXTRA_TITLE,name);
            picker(i,SAVE);
        }
        @JavascriptInterface public String takeFile(){
            String s=incoming;
            incoming=null;
            return s;
        }
    }
    private String loadCover(Uri uri) throws IOException{
        ContentResolver resolver=getContentResolver();
        Bitmap image;
        if(Build.VERSION.SDK_INT>=28){
            image=ImageDecoder.decodeBitmap(ImageDecoder.createSource(resolver,uri),(decoder,info,source)->{
                decoder.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
                int w=info.getSize().getWidth(),h=info.getSize().getHeight();
                double ratio=Math.min(1,1920.0/Math.max(w,h));
                decoder.setTargetSize(Math.max(1,(int)(w*ratio)),Math.max(1,(int)(h*ratio)));
            });
        }else{
            BitmapFactory.Options opt=new BitmapFactory.Options();
            opt.inJustDecodeBounds=true;
            try(InputStream in=resolver.openInputStream(uri)){BitmapFactory.decodeStream(in,null,opt);}
            opt.inJustDecodeBounds=false;
            opt.inSampleSize=1;
            while(Math.max(opt.outWidth,opt.outHeight)/opt.inSampleSize>1920)opt.inSampleSize*=2;
            try(InputStream in=resolver.openInputStream(uri)){image=BitmapFactory.decodeStream(in,null,opt);}
            if(image==null)throw new IOException();
            try(InputStream in=resolver.openInputStream(uri)){
                android.media.ExifInterface exif=new android.media.ExifInterface(in);
                int rotation=exif.getAttributeInt(android.media.ExifInterface.TAG_ORIENTATION,1);
                if(rotation>=2&&rotation<=8){
                    Matrix m=new Matrix();
                    if(rotation==2||rotation==4||rotation==5||rotation==7)m.postScale(-1,1);
                    int[] degrees={0,0,0,180,180,270,90,90,270};
                    m.postRotate(degrees[rotation]);
                    image=Bitmap.createBitmap(image,0,0,image.getWidth(),image.getHeight(),m,true);
                }
            }catch(IOException ignored){}
        }
        ByteArrayOutputStream bytes=new ByteArrayOutputStream();
        try{if(!image.compress(Bitmap.CompressFormat.JPEG,85,bytes))throw new IOException();}
        finally{image.recycle();}
        return "data:image/jpeg;base64,"+Base64.encodeToString(bytes.toByteArray(),Base64.NO_WRAP);
    }
    @Override protected void onActivityResult(int request,int result,Intent intent){
        super.onActivityResult(request,result,intent);
        if(result!=RESULT_OK||intent==null||intent.getData()==null){output=null;return;}
        final Uri uri=intent.getData();
        if(!"content".equals(uri.getScheme())){message("请通过系统文件管理器选择文件");return;}
        final String pending=output;
        output=null;
        worker.execute(()->{
            try{
                if(request==PHOTO){
                    incoming=loadCover(uri);
                    js("previewPhoto(Isle.takeFile())");
                }else if(request==SAVE){
                    if(pending==null){message("请重新导出文件");return;}
                    try(OutputStream out=getContentResolver().openOutputStream(uri,"wt")){
                        if(out==null)throw new IOException();
                        out.write(pending.getBytes(StandardCharsets.UTF_8));
                    }
                    message("文件已保存");
                }else if(request==OPEN_HTML||request==OPEN_JSON){
                    try(InputStream in=getContentResolver().openInputStream(uri);
                        ByteArrayOutputStream buf=new ByteArrayOutputStream()){
                        if(in==null)throw new IOException();
                        byte[] block=new byte[16384];int n;
                        while((n=in.read(block))!=-1){
                            if(buf.size()+n>MAX_FILE){message("请选择不超过 32 MB 的文件");return;}
                            buf.write(block,0,n);
                        }
                        incoming=buf.toString("UTF-8");
                    }
                    js("receiveFile('"+(request==OPEN_HTML?"html":"json")+"',Isle.takeFile())");
                }
            }catch(Exception | OutOfMemoryError ex){message(request==SAVE?"写入失败，请选择其他保存位置":"无法读取，请重新选择文件");}
        });
    }
    @Override public void onBackPressed(){
        if(!ready){super.onBackPressed();return;}
        web.evaluateJavascript("back()",result->{if(!"true".equals(result))finish();});
    }
    @Override protected void onDestroy(){
        worker.shutdown();
        web.removeJavascriptInterface("Isle");
        web.destroy();
        super.onDestroy();
    }
}
