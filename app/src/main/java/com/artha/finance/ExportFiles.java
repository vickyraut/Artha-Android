package com.artha.finance;
import android.content.*;import android.net.Uri;import android.graphics.*;import android.graphics.pdf.PdfDocument;import org.json.*;import java.io.*;import java.nio.charset.StandardCharsets;import java.util.zip.*;
class ExportFiles{
    static void share(Context c,String format,String payload,String label)throws Exception{
        if(!format.matches("csv|json|pdf|xlsx"))throw new IllegalArgumentException("Format");
        File dir=new File(c.getCacheDir(),"exports");dir.mkdirs();String safe=label.replaceAll("[^a-zA-Z0-9_-]","_");File f=new File(dir,"Artha-"+safe+"-"+System.currentTimeMillis()+"."+format);
        if(format.equals("pdf"))pdf(f,new JSONArray(payload));
        else if(format.equals("xlsx"))xlsx(f,new JSONArray(payload));
        else try(FileOutputStream out=new FileOutputStream(f)){out.write(payload.getBytes(StandardCharsets.UTF_8));}
        Uri uri=Uri.parse("content://com.artha.finance.files/"+f.getName());String mime=new ShareProvider().getType(uri);
        Intent i=new Intent(Intent.ACTION_SEND).setType(mime).putExtra(Intent.EXTRA_STREAM,uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);i.setClipData(ClipData.newRawUri(f.getName(),uri));c.startActivity(Intent.createChooser(i,"Share or save Artha report"));
    }
    static void pdf(File file,JSONArray rows)throws Exception{
        PdfDocument doc=new PdfDocument();Paint p=new Paint(Paint.ANTI_ALIAS_FLAG);p.setTextSize(12);int pageNo=1,y=54;
        PdfDocument.Page page=doc.startPage(new PdfDocument.PageInfo.Builder(595,842,pageNo).create());
        p.setColor(Color.rgb(24,62,46));p.setTextSize(25);page.getCanvas().drawText("artha.  /  Financial report",38,y,p);y+=38;p.setTextSize(11);p.setColor(Color.DKGRAY);
        for(int i=0;i<rows.length();i++){
            String line=rows.optString(i);
            while(!line.isEmpty()){
                if(y>795){doc.finishPage(page);page=doc.startPage(new PdfDocument.PageInfo.Builder(595,842,++pageNo).create());y=50;}
                int n=p.breakText(line,true,520,null);if(n<=0)n=1;page.getCanvas().drawText(line.substring(0,n),38,y,p);line=line.substring(n);y+=18;
            }
            if(rows.optString(i).isEmpty())y+=12;
        }
        doc.finishPage(page);try(FileOutputStream o=new FileOutputStream(file)){doc.writeTo(o);}doc.close();
    }
    static String xml(String s){return s.replace("&","&amp;").replace("<","&lt;").replace(">","&gt;").replace("\"","&quot;").replaceAll("[\\x00-\\x08\\x0B\\x0C\\x0E-\\x1F]","");}
    static void part(ZipOutputStream z,String name,String data)throws Exception{z.putNextEntry(new ZipEntry(name));z.write(data.getBytes(StandardCharsets.UTF_8));z.closeEntry();}
    static final String H="<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>";
    static void xlsx(File f,JSONArray sheets)throws Exception {
        try(ZipOutputStream z=new ZipOutputStream(new FileOutputStream(f))){
            String types="<Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\"><Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/><Default Extension=\"xml\" ContentType=\"application/xml\"/><Override PartName=\"/xl/workbook.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml\"/>";
            String work="<workbook xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\" xmlns:r=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships\"><sheets>";
            String rel="<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\">";
            for(int i=0;i<sheets.length();i++){
                int n=i+1;JSONObject s=sheets.getJSONObject(i);types+="<Override PartName=\"/xl/worksheets/sheet"+n+".xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml\"/>";
                work+="<sheet name=\""+xml(s.getString("name"))+"\" sheetId=\""+n+"\" r:id=\"rId"+n+"\"/>";rel+="<Relationship Id=\"rId"+n+"\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet\" Target=\"worksheets/sheet"+n+".xml\"/>";
                StringBuilder data=new StringBuilder(H+"<worksheet xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\"><sheetData>");JSONArray rows=s.getJSONArray("rows");
                for(int r=0;r<rows.length();r++){JSONArray cells=rows.getJSONArray(r);data.append("<row r=\"").append(r+1).append("\">");for(int k=0;k<cells.length();k++){String address=String.valueOf((char)('A'+k))+(r+1);Object v=cells.get(k);if(v instanceof Number)data.append("<c r=\"").append(address).append("\"><v>").append(v).append("</v></c>");else data.append("<c r=\"").append(address).append("\" t=\"inlineStr\"><is><t xml:space=\"preserve\">").append(xml(String.valueOf(v))).append("</t></is></c>");}data.append("</row>");}data.append("</sheetData></worksheet>");
                part(z,"xl/worksheets/sheet"+n+".xml",data.toString());
            }
            part(z,"[Content_Types].xml",H+types+"</Types>");part(z,"_rels/.rels",H+"<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\"><Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument\" Target=\"xl/workbook.xml\"/></Relationships>");part(z,"xl/workbook.xml",H+work+"</sheets></workbook>");part(z,"xl/_rels/workbook.xml.rels",H+rel+"</Relationships>");
        }
    }
}
