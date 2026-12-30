package com.artha.finance;
import android.app.*;import android.appwidget.*;import android.content.*;import android.widget.RemoteViews;
import org.json.*;import java.time.LocalDate;import java.util.*;import java.text.NumberFormat;
public class BudgetWidget extends AppWidgetProvider{
    static boolean positive(String kind){return Arrays.asList("income","sell","borrow","recover","dividend").contains(kind);}
    static String allowance(Context c){
        try{
            String raw=MainActivity.read(c);if(raw.isEmpty())return "₹0";
            JSONObject d=new JSONObject(raw);JSONArray wallets=d.getJSONArray("wallets"),tx=d.getJSONArray("tx"),budgets=d.getJSONArray("budgets");
            LocalDate now=LocalDate.now();String day=now.toString(),month=day.substring(0,7);long cash=0,plan=0,spent=0,today=0;HashSet<String> available=new HashSet<>(),categories=new HashSet<>();
            for(int i=0;i<wallets.length();i++){JSONObject w=wallets.getJSONObject(i);if(!w.getBoolean("reserved")){available.add(w.getString("id"));cash+=w.getLong("opening");}}
            for(int i=0;i<budgets.length();i++){JSONObject b=budgets.getJSONObject(i);if(month.equals(b.getString("month"))){plan+=b.getLong("amount");categories.add(b.getString("category"));}}
            for(int i=0;i<tx.length();i++){
                JSONObject t=tx.getJSONObject(i);long a=t.getLong("amount");String kind=t.getString("kind"),date=t.getString("date");
                if(available.contains(t.getString("wallet")))cash+=positive(kind)?a:-a;
                if(kind.equals("transfer")&&available.contains(t.optString("target")))cash+=a;
                if(kind.equals("expense")&&date.startsWith(month)&&(plan==0||categories.contains(t.optString("category")))){spent+=a;if(day.equals(date))today+=a;}
            }
            cash=Math.max(0,cash);int days=now.lengthOfMonth()-now.getDayOfMonth()+1;
            long daily=Math.min(cash,Math.max(0,plan>0?Math.max(0,plan-spent+today)/days-today:(cash+today)/days-today));
            String currency=d.optString("currency","INR");
            NumberFormat f=NumberFormat.getCurrencyInstance(currency.equals("INR")?new Locale("en","IN"):Locale.US);f.setCurrency(Currency.getInstance(currency));f.setMaximumFractionDigits(2);f.setMinimumFractionDigits(daily%100==0?0:2);return f.format(daily/100.0);
        }catch(Exception e){return "Open Artha";}
    }
    @Override public void onUpdate(Context c,AppWidgetManager m,int[] ids){
        android.content.SharedPreferences p=c.getSharedPreferences("widget",0);
        String amount=p.getBoolean("locked",false)?"Open Artha":allowance(c);
        for(int id:ids){
            RemoteViews v=new RemoteViews(c.getPackageName(),R.layout.budget_widget);
            v.setTextViewText(R.id.widget_amount,amount);
            Intent i=new Intent(c,MainActivity.class).setAction("com.artha.finance.EXPENSE").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_CLEAR_TOP);
            v.setOnClickPendingIntent(R.id.widget_add,PendingIntent.getActivity(c,1,i,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE));m.updateAppWidget(id,v);
        }
    }
    static void refresh(Context c){AppWidgetManager m=AppWidgetManager.getInstance(c);new BudgetWidget().onUpdate(c,m,m.getAppWidgetIds(new ComponentName(c,BudgetWidget.class)));}
}
