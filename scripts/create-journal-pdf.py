from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import cm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import PageBreak, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "output" / "pdf" / "Ajete-Ibishi-F1-Ditari.pdf"
FONT = Path(r"C:\Windows\Fonts\arial.ttf")
FONT_BOLD = Path(r"C:\Windows\Fonts\arialbd.ttf")


def p(text, style):
    return Paragraph(text, style)


def footer(canvas, document):
    canvas.saveState()
    canvas.setFont("AirSense", 8)
    canvas.setFillColor(colors.HexColor("#59636e"))
    canvas.drawString(2 * cm, 1.15 * cm, "AirSense - F1 Arkitektura - Ajete Ibishi")
    canvas.drawRightString(A4[0] - 2 * cm, 1.15 * cm, f"Faqe {document.page}")
    canvas.restoreState()


def main():
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    pdfmetrics.registerFont(TTFont("AirSense", str(FONT)))
    pdfmetrics.registerFont(TTFont("AirSense-Bold", str(FONT_BOLD)))

    styles = getSampleStyleSheet()
    title = ParagraphStyle("Title", parent=styles["Title"], fontName="AirSense-Bold", fontSize=18, leading=22, textColor=colors.HexColor("#123b5d"), spaceAfter=8)
    subtitle = ParagraphStyle("Subtitle", parent=styles["BodyText"], fontName="AirSense", fontSize=9.3, leading=12, spaceAfter=3)
    heading = ParagraphStyle("Heading", parent=styles["Heading2"], fontName="AirSense-Bold", fontSize=11.6, leading=14, textColor=colors.HexColor("#123b5d"), spaceBefore=9, spaceAfter=4)
    body = ParagraphStyle("Body", parent=styles["BodyText"], fontName="AirSense", fontSize=9.2, leading=12.2, spaceAfter=5)
    small = ParagraphStyle("Small", parent=body, fontSize=7.5, leading=9.2)

    story = [
        p("Ditari i inxhinierit - F1", title),
        p("Projekti: AirSense - Cilësia e ajrit në Mitrovicë", subtitle),
        p("Studentja: Ajete Ibishi", subtitle),
        p("Lënda: Inxhinieri Softuerike për Sisteme në Shkallë Cloud (104CEC)", subtitle),
        p("Faza: F1 - Arkitektura | Data: 18 nëntor 2026", subtitle),
        p("1. Çfarë realizova në këtë fazë", heading),
        p("Në fazën F1 realizova dizajnin fillestar të AirSense, një sistem IoT për monitorimin e PM2.5 dhe PM10 në Mitrovicë. Problemi qendror është pranimi i matjeve nga 1,000 sensorë çdo 5 sekonda, që përfaqëson rreth 200 mesazhe në sekondë. Përveç ruajtjes së matjeve, sistemi duhet të krijojë alarm për tejkalimin e pragut të ndotjes brenda 10 sekondash në p95.", body),
        p("Për ta përballuar këtë kërkesë, e ndava sistemin në tri mikroshërbime me përgjegjësi të qarta. ingest-service pranon dhe validon matjet nga sensorët ose edge gateway-t; alert-service vlerëson pragjet e PM2.5/PM10 dhe krijon alarmet; ndërsa dashboard-service përgatit agregatet një-minutëshe dhe API-në për hartën e qytetit. Kjo ndarje dokumentohet me diagramet C4 Level 1 dhe Level 2, tabelën e pronësisë së të dhënave, kontratat OpenAPI dhe tre ADR.", body),
        p("Gjithashtu përgatita skeletet e tri shërbimeve në Node.js/TypeScript. Secili shërbim mund të niset lokalisht dhe ekspozon endpoint-in GET /health. Kjo e bën arkitekturën të verifikueshme që në F1, edhe pse broker-i, time-series database dhe dashboard-i vizual do të implementohen në fazat pasuese.", body),
        p("2. Numrat e mi të matur", heading),
    ]
    rows = [
        [p("Metrika", small), p("Rezultati", small), p("Si e mata", small)],
        [p("GET /health - ingest-service", small), p("200 në 393 ms", small), p("Invoke-WebRequest + Stopwatch", small)],
        [p("GET /health - alert-service", small), p("200 në 24 ms", small), p("Invoke-WebRequest + Stopwatch", small)],
        [p("GET /health - dashboard-service", small), p("200 në 11 ms", small), p("Invoke-WebRequest + Stopwatch", small)],
        [p("POST /measurements - ingest-service", small), p("202 në 37 ms", small), p("Payload PM2.5/PM10 + Stopwatch", small)],
        [p("Vetëkontrolli i F1", small), p("32 PASS, 0 FAIL", small), p("bash kontrolli/check-f1.sh", small)],
    ]
    table = Table(rows, colWidths=[6.3 * cm, 3.2 * cm, 5.7 * cm], repeatRows=1)
    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#123b5d")), ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("GRID", (0, 0), (-1, -1), 0.35, colors.HexColor("#b6c0ca")), ("BACKGROUND", (0, 1), (-1, -1), colors.HexColor("#f3f7fa")),
        ("VALIGN", (0, 0), (-1, -1), "TOP"), ("LEFTPADDING", (0, 0), (-1, -1), 5), ("RIGHTPADDING", (0, 0), (-1, -1), 5),
        ("TOPPADDING", (0, 0), (-1, -1), 4), ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
    ]))
    story.extend([
        table,
        p("Matjet tregojnë se tri skeletet nisen dhe përgjigjen me sukses. Vlera 393 ms për kërkesën e parë te ingest-service përfshin overhead-in e kërkesës së parë lokale; matjet e tjera janë dukshëm më të shpejta. Këto nuk janë ende prova e SLO-së nën ngarkesën 200 mesazhe/s, sepse ajo kërkon load test dhe implementimin e ruajtjes/broker-it në fazat e ardhshme.", body),
        p("3. Vendimet kryesore arkitekturore", heading),
        p("Vendimi 1 - rrjedhë event-driven pas ingest-it. Pas pranimit të matjes, ingest-service do të publikojë measurement.received në message broker. Refuzova variantin ku ingest pret përgjigje HTTP nga alert-service dhe dashboard-service, sepse dështimi ose vonesa e njërit prej tyre mund të bllokojë pranimin e 200 mesazheve/s. Çmimi është nevoja për broker, retry dhe monitorim të consumer lag.", body),
        PageBreak(),
        p("3. Vendimet kryesore arkitekturore (vazhdim)", heading),
        p("Vendimi 2 - database per service. Çdo shërbim zotëron të dhënat e veta: ingest ruan raw measurements për 7 ditë, alert ruan pragjet dhe alarmet, ndërsa dashboard ruan agregatet një-minutëshe për 90 ditë. Refuzova database-in e përbashkët, sepse query-t e dashboard-it ose ndryshimet e skemës mund të ndikojnë në procesin kritik të ingest-it. Pasoja është eventual consistency e vogël dhe nevoja për pipeline të agregimit.", body),
        p("Vendimi 3 - idempotencë me eventId. Matja mund të arrijë dy herë për shkak të retry nga gateway ose at-least-once delivery. Prandaj alert-service do të ruajë eventId e përpunuara dhe nuk do të krijojë alarm të dytë për të njëjtën ngjarje. Refuzova at-most-once delivery, sepse mund të humbasë matje dhe kjo bie ndesh me kërkesën për 0 humbje.", body),
        p("4. Objektivat SLO", heading),
        p("SLO-ja e parë është që për 95% të matjeve që tejkalojnë pragun, koha nga pranimi në ingest-service deri kur alarmi bëhet i dukshëm në dashboard të jetë maksimumi 10 sekonda. Kjo do të matet me timestamp-et acceptedAt dhe visibleAt dhe me p95 të diferencës së tyre.", body),
        p("SLO-ja e dytë është që në ngarkesën reale prej 200 mesazhe/s, të paktën 99.9% e kërkesave valide POST /measurements të marrin përgjigje 2xx me p95 maksimumi 500 ms. Në fazat pasuese do të përdor një load test me eventId unik dhe do të krahasoj kërkesat 2xx, matjet e ruajtura dhe eventet e publikuara për të zbuluar humbje të mundshme.", body),
        p("5. Ku gaboi AI dhe si e korrigjova", heading),
        p("Në një propozim të parë, AI e përshkroi dashboard-service si shërbim që ‘lexon alarmet’, por pa sqaruar pronësinë e të dhënave dhe mënyrën e komunikimit. Nëse kjo do të nënkuptonte lexim direkt nga database-i i alert-service, do të shkelte rregullin database-per-service dhe do të krijonte coupling mes dy shërbimeve.", body),
        p("E korrigjova vendimin duke përcaktuar që alert-service publikon ngjarjen alert.created. Dashboard-service e konsumon ngjarjen dhe ruan pamjen e vet të alarmit për dashboard. Kështu secili shërbim ruan pronësinë e të dhënave të veta dhe komunikimi mbetet i dokumentuar me ngjarje.", body),
        p("6. Përfundimi dhe hapat teknikë pas arkitekturës", heading),
        p("F1 e ktheu idenë e AirSense nga një përshkrim i përgjithshëm në një arkitekturë të ndarë, të matshme dhe të provueshme. Tani dihet cili shërbim pranon matjen, cili shërbim krijon alarm, cili shërbim përgatit të dhënat për hartë dhe kush është pronari i secilës të dhënë.", body),
        p("Hapi teknik i ardhshëm është implementimi i komunikimit të dokumentuar: message broker, një thirrje sinkrone me timeout, rrjedha asinkrone measurement.received, transactional outbox dhe konsumues idempotent. Pas kësaj do të mund të provohet realisht që një konsumues i ndalur nuk humb mesazhe dhe që një ngjarje e dërguar dy herë prodhon vetëm një efekt.", body),
    ])
    document = SimpleDocTemplate(str(OUTPUT), pagesize=A4, rightMargin=2 * cm, leftMargin=2 * cm, topMargin=1.7 * cm, bottomMargin=2 * cm, title="Ditari i inxhinierit - F1 - AirSense - Ajete Ibishi")
    document.build(story, onFirstPage=footer, onLaterPages=footer)
    print(OUTPUT)


if __name__ == "__main__":
    main()
