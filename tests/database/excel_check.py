"""Independent Excel fixtures and export verification using simulated data."""
import datetime
import pathlib
import sys
import openpyxl
import xlsxwriter

out = pathlib.Path(sys.argv[1])
out.mkdir(exist_ok=True, parents=True)
header = ["Date", "Lot", "Shift", "Sample", "QC decision", "QC defect type", "Model decision", "Confidence threshold"]
if len(sys.argv) < 3:
    book = xlsxwriter.Workbook(out / "shared.xlsx")
    sheet = book.add_worksheet("Register")
    sheet.write_row(0, 0, header)
    sheet.write_datetime(1, 0, datetime.datetime(2026, 6, 2), book.add_format({"num_format":"yyyy-mm-dd"}))
    sheet.write_row(1, 1, ["L12", "A", "0007", "NG", "Hole", "Yes", 0.08])
    book.close()
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.append(header)
    ws.append([datetime.date(2026, 6, 2), "L13", "B", "0008", "OK", None, "No", 0.0])
    wb.save(out / "inline.xlsx")
    ws["D2"] = "=2+2"
    wb.save(out / "formula.xlsx")
else:
    wb = openpyxl.load_workbook(out / "filtered.xlsx")
    assert wb.sheetnames == ["Records","History","Summary"]
    rows = list(wb["Records"].values)
    assert len(rows) == 6 and all(r[1] == "L08" for r in rows[1:])
    assert rows[1][3:5] == ("M001","OK")
    assert wb["History"].max_row == 8
    assert wb["Summary"]["B3"].value == 60
    print("PASS independent workbook check · 5 inspections, 7 history events, 60% NG")
