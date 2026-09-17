from pathlib import Path
import re, html, json
from xml.sax.saxutils import escape
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from reportlab.platypus import BaseDocTemplate, PageTemplate, Frame, Paragraph, Spacer, Table, TableStyle, PageBreak, KeepTogether
from reportlab.platypus.tableofcontents import TableOfContents
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont

ROOT=Path(__file__).resolve().parents[1]
SOURCE=Path(__file__).with_name('Al Bayt RMS SRS.md')
STEM='Al Bayt RMS Software Requirements Specification v2.0'
text=SOURCE.read_text(encoding='utf-8')
assert not re.search(r'alcohol',text,re.I)

blocks=[]
lines=text.splitlines(); i=0
while i<len(lines):
    line=lines[i].strip()
    if not line: i+=1; continue
    if line.startswith('|'):
        rows=[]
        while i<len(lines) and lines[i].strip().startswith('|'):
            rows.append([x.strip() for x in lines[i].strip().strip('|').split('|')]); i+=1
        blocks.append(('table',rows)); continue
    m=re.match(r'^(#{1,3}) (.*)',line)
    blocks.append(('h'+str(len(m[1])),m[2]) if m else ('p',line)); i+=1

FONT=Path('C:/Windows/Fonts')
for name,file in [('Body','calibri.ttf'),('BodyBold','calibrib.ttf'),('BodyItalic','calibrii.ttf')]:
    pdfmetrics.registerFont(TTFont(name,str(FONT/file)))
pdfmetrics.registerFontFamily('Body',normal='Body',bold='BodyBold',italic='BodyItalic',boldItalic='BodyBold')
styles=getSampleStyleSheet()
styles.add(ParagraphStyle(name='BodySRS',fontName='Body',fontSize=10.2,leading=14.0,spaceAfter=7,textColor=colors.HexColor('#20242A')))
styles.add(ParagraphStyle(name='H2SRS',fontName='BodyBold',fontSize=17,leading=21,spaceBefore=18,spaceAfter=10,keepWithNext=True,textColor=colors.black))
styles.add(ParagraphStyle(name='H3SRS',fontName='BodyBold',fontSize=12.5,leading=16,spaceBefore=12,spaceAfter=7,keepWithNext=True,textColor=colors.black))
styles.add(ParagraphStyle(name='CellSRS',fontName='Body',fontSize=9,leading=12,spaceAfter=0))
styles.add(ParagraphStyle(name='HeadCellSRS',fontName='BodyBold',fontSize=9,leading=12,textColor=colors.white))
styles.add(ParagraphStyle(name='CoverTitle',fontName='BodyBold',fontSize=30,leading=35,spaceAfter=15,textColor=colors.black))
styles.add(ParagraphStyle(name='CoverSub',fontName='Body',fontSize=23,leading=28,spaceAfter=24,textColor=colors.black))
styles.add(ParagraphStyle(name='Meta',fontName='BodyBold',fontSize=10.5,leading=15,spaceAfter=20,textColor=colors.HexColor('#555555')))
styles.add(ParagraphStyle(name='TOCSRS',fontName='Body',fontSize=10.5,leading=13,spaceBefore=1,spaceAfter=0,leftIndent=0,firstLineIndent=0))

def rich(s):
    s=escape(s)
    s=re.sub(r'^([A-Z]+(?:-[A-Z]+)?-\d{2})\b',r'<b>\1</b>',s)
    return re.sub(r'(https://\S+)',r'<link href="\1" color="#285577">\1</link>',s)

class SRS(BaseDocTemplate):
    def __init__(self,path):
        super().__init__(str(path),pagesize=A4,leftMargin=47,rightMargin=47,topMargin=49,bottomMargin=48,title='Al Bayt Restaurant Software Requirements Specification',author='Al Bayt Restaurant',pageCompression=1)
        frame=Frame(self.leftMargin,self.bottomMargin,self.width,self.height,id='normal',leftPadding=0,rightPadding=0,topPadding=0,bottomPadding=0)
        self.addPageTemplates(PageTemplate(id='all',frames=frame,onPage=self.decorate))
    def decorate(self,c,doc):
        c.saveState(); c.setFont('Body',8); c.setFillColor(colors.HexColor('#666666'))
        if doc.page>1:
            c.drawString(47,A4[1]-29,'AL BAYT RESTAURANT  |  SOFTWARE REQUIREMENTS SPECIFICATION')
        c.drawString(47,27,'Version 2.0  |  Client review and approval  |  16 September 2026')
        c.drawRightString(A4[0]-47,27,str(doc.page)); c.restoreState()
    def afterFlowable(self,f):
        if isinstance(f,Paragraph) and f.style.name=='H2SRS' and f.getPlainText()!='Contents':
            title=f.getPlainText(); key='section-'+str(self.seq.nextf('heading'))
            self.canv.bookmarkPage(key); self.canv.addOutlineEntry(title,key,level=0)
            self.notify('TOCEntry',(0,title,self.page,key))

class SolidParagraph(Paragraph):
    def split(self, availWidth, availHeight):
        return []

pdf=SRS(ROOT/(STEM+'.pdf')); story=[]
cover=True; h1=0
for kind,value in blocks:
    if kind=='h1':
        if h1==0: story.append(Spacer(1,28))
        story.append(Paragraph(escape(value),styles['CoverTitle' if h1==0 else 'CoverSub'])); h1+=1
    elif kind=='h2':
        if cover:
            story.append(PageBreak()); story.append(Paragraph('Contents',styles['H2SRS']))
            toc=TableOfContents(); toc.levelStyles=[styles['TOCSRS']]; story.append(toc); story.append(PageBreak()); cover=False
        if value.startswith('Appendix B '): story.append(PageBreak())
        story.append(Paragraph(escape(value),styles['H2SRS']))
    elif kind=='h3': story.append(Paragraph(escape(value),styles['H3SRS']))
    elif kind=='p': story.append(SolidParagraph(rich(value),styles['Meta'] if value.startswith('Version 2.0 |') else styles['BodySRS']))
    else:
        n=len(value[0]); widths=[pdf.width*.32,pdf.width*.68] if n==2 else [pdf.width/n]*n
        if value[0][0]=='ID': widths=[pdf.width*.13,pdf.width*.63,pdf.width*.24]
        if n==4: widths=[pdf.width*.40,pdf.width*.22,pdf.width*.22,pdf.width*.16]
        rows=[[Paragraph(rich(cell),styles['HeadCellSRS' if r==0 else 'CellSRS']) for cell in row] for r,row in enumerate(value)]
        tab=Table(rows,colWidths=widths,repeatRows=1,hAlign='LEFT')
        tab.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,0),colors.HexColor('#263444')),('ROWBACKGROUNDS',(0,1),(-1,-1),[colors.white,colors.HexColor('#F3F5F7')]),('GRID',(0,0),(-1,-1),.4,colors.HexColor('#D9D9D9')),('VALIGN',(0,0),(-1,-1),'MIDDLE'),('LEFTPADDING',(0,0),(-1,-1),8),('RIGHTPADDING',(0,0),(-1,-1),8),('TOPPADDING',(0,0),(-1,-1),7),('BOTTOMPADDING',(0,0),(-1,-1),7)]))
        story.extend([tab,Spacer(1,10)])
pdf.multiBuild(story)

# Editable Word counterpart from the same structured content.
doc=Document(); sec=doc.sections[0]
sec.page_width=Inches(8.2677); sec.page_height=Inches(11.6929)
sec.top_margin=sec.bottom_margin=Inches(.68); sec.left_margin=sec.right_margin=Inches(.66)
for name in ['Normal','Title','Subtitle','Heading 1','Heading 2']:
    s=doc.styles[name]; s.font.name='Calibri'; s.font.color.rgb=RGBColor(0,0,0)
doc.styles['Normal'].font.size=Pt(10.5)
doc.styles['Normal'].paragraph_format.space_after=Pt(7)
doc.styles['Normal'].paragraph_format.line_spacing=1.12
doc.styles['Title'].font.size=Pt(30); doc.styles['Subtitle'].font.size=Pt(23)
doc.styles['Heading 1'].font.size=Pt(17); doc.styles['Heading 2'].font.size=Pt(12.5)
footer=sec.footer.paragraphs[0]; footer.style=doc.styles['Normal']
footer.add_run('Al Bayt RMS  |  Version 2.0  |  Client review     ')
field=OxmlElement('w:fldSimple'); field.set(qn('w:instr'),'PAGE'); footer._p.append(field)
for r in footer.runs: r.font.size=Pt(8)
cover=True; h1=0
for kind,value in blocks:
    if kind=='h1': doc.add_paragraph(value,'Title' if h1==0 else 'Subtitle'); h1+=1
    elif kind=='h2':
        if cover:
            doc.add_page_break(); doc.add_heading('Contents',1)
            for k,v in blocks:
                if k=='h2':
                    p=doc.add_paragraph(v); p.paragraph_format.space_after=Pt(2)
            doc.add_page_break(); cover=False
        doc.add_heading(value,1)
    elif kind=='h3': doc.add_heading(value,2)
    elif kind=='p':
        p=doc.add_paragraph(); m=re.match(r'^([A-Z]+(?:-[A-Z]+)?-\d{2})(.*)',value)
        if m: p.add_run(m[1]).bold=True; p.add_run(m[2])
        else: p.add_run(value)
    else:
        tab=doc.add_table(rows=0,cols=len(value[0])); tab.autofit=False
        widths=[2.15,4.79] if len(value[0])==2 else [6.94/len(value[0])]*len(value[0])
        if value[0][0]=='ID': widths=[.9,4.37,1.67]
        for r,row in enumerate(value):
            cells=tab.add_row().cells
            for j,cell in enumerate(row):
                cells[j].width=Inches(widths[j]); cells[j].text=cell
                tcPr=cells[j]._tc.get_or_add_tcPr()
                shd=OxmlElement('w:shd'); shd.set(qn('w:fill'),'263444' if r==0 else ('F3F5F7' if r%2==0 else 'FFFFFF')); tcPr.append(shd)
                borders=OxmlElement('w:tcBorders')
                for edge in ['top','left','bottom','right']:
                    e=OxmlElement('w:'+edge); e.set(qn('w:val'),'single'); e.set(qn('w:sz'),'4'); e.set(qn('w:color'),'D9D9D9'); borders.append(e)
                tcPr.append(borders)
                margins=OxmlElement('w:tcMar')
                for edge in ['top','left','bottom','right']:
                    e=OxmlElement('w:'+edge); e.set(qn('w:w'),'90'); e.set(qn('w:type'),'dxa'); margins.append(e)
                tcPr.append(margins)
                for p in cells[j].paragraphs:
                    p.paragraph_format.space_after=Pt(2)
                    for run in p.runs:
                        run.font.size=Pt(9)
                        if r==0: run.bold=True; run.font.color.rgb=RGBColor(255,255,255)
            trPr=tab.rows[-1]._tr.get_or_add_trPr(); no=OxmlElement('w:cantSplit'); trPr.append(no)
            if r==0: trPr.append(OxmlElement('w:tblHeader'))
        doc.add_paragraph().paragraph_format.space_after=Pt(2)
doc.core_properties.title='Al Bayt Restaurant Software Requirements Specification'
doc.core_properties.author='Al Bayt Restaurant'
doc.core_properties.subject='Client approval baseline for local restaurant management system'
(ROOT/'qa'/'drafts').mkdir(parents=True,exist_ok=True)
doc.save(ROOT/'qa'/'drafts'/(STEM+'.unverified.docx'))

# Readable and editable HTML counterpart, using only local content.
parts=['<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Al Bayt RMS Software Requirements Specification</title><style>body{font:16px/1.65 Calibri,Arial,sans-serif;color:#20242a;max-width:940px;margin:60px auto;padding:0 28px}h1,h2,h3{color:#000;line-height:1.2}h1{font-size:34px}h2{margin-top:44px;font-size:25px}h3{margin-top:28px;font-size:20px}table{border-collapse:collapse;width:100%;margin:20px 0;font-size:14px}td,th{border:1px solid #d9d9d9;padding:10px;text-align:left}th{background:#263444;color:white}tr:nth-child(even){background:#f3f5f7}a{color:#285577}p{margin:0 0 15px}@media print{body{margin:0;max-width:none;font-size:10pt}h2,h3{break-after:avoid}tr{break-inside:avoid}thead{display:table-header-group}@page{size:A4;margin:18mm}}</style><main>']
for kind,value in blocks:
    if kind=='table':
        parts.append('<table><thead><tr>'+''.join('<th>'+html.escape(x)+'</th>' for x in value[0])+'</tr></thead><tbody>')
        for row in value[1:]: parts.append('<tr>'+''.join('<td>'+html.escape(x)+'</td>' for x in row)+'</tr>')
        parts.append('</tbody></table>')
    else:
        s=html.escape(value); s=re.sub(r'^([A-Z]+(?:-[A-Z]+)?-\d{2})\b',r'<strong>\1</strong>',s)
        s=re.sub(r'(https://\S+)',r'<a href="\1">\1</a>',s)
        parts.append(f'<{kind}>{s}</{kind}>')
parts.append('</main></html>'); (ROOT/(STEM+'.html')).write_text('\n'.join(parts),encoding='utf-8')

ids=re.findall(r'^([A-Z]+(?:-[A-Z]+)?-\d{2})\b',text,re.M)
assert len(ids)==len(set(ids)), 'Duplicate requirement IDs'
summary={'word_count':len(text.split()),'unique_requirement_and_test_ids':len(ids),'tables':sum(k=='table' for k,v in blocks),'sections':sum(k=='h2' for k,v in blocks)}
(ROOT/'qa'/'checks').mkdir(parents=True,exist_ok=True)
(ROOT/'qa'/'checks'/'content-check.json').write_text(json.dumps(summary,indent=2))
print(json.dumps(summary)); print(ROOT)
