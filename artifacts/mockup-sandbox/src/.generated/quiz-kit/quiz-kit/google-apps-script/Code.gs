// 구글 시트 > 확장 프로그램 > Apps Script 에 붙여넣고 웹 앱으로 배포하세요.
// SECRET 값은 Next.js의 GOOGLE_SCRIPT_SECRET 과 같아야 합니다.
const SECRET = "여기에-긴-임의-문자열을-넣으세요";
const SHEET_NAME = "점수";

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    if (data.secret !== SECRET) {
      return json({ ok: false, error: "unauthorized" });
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = ss.getSheetByName(SHEET_NAME);
    if (!sheet) {
      sheet = ss.insertSheet(SHEET_NAME);
      sheet.appendRow(["제출시각", "이름", "점수", "총문항", "비율(%)", "고른 답(번호)"]);
      sheet.setFrozenRows(1);
    }

    const total = Number(data.total) || 0;
    const score = Number(data.score) || 0;
    sheet.appendRow([
      new Date(),
      String(data.name).slice(0, 30),
      score,
      total,
      total ? Math.round((score / total) * 100) : 0,
      String(data.picked || ""),
    ]);
    return json({ ok: true });
  } catch (err) {
    return json({ ok: false, error: String(err) });
  }
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}
