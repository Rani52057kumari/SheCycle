import PeriodRecord from '../models/PeriodRecord.js';
import User from '../models/User.js';
import { buildCycleSummary } from '../services/predictionService.js';
import PDFDocument from 'pdfkit';
import { dateKey, daysBetween } from '../utils/dateUtils.js';

const REPORT_COLORS = {
  plum: '#493546',
  rose: '#b96683',
  muted: '#857985',
  border: '#eadfe5',
  pale: '#fbf3f6',
  white: '#ffffff',
};

function reportDate(value, options = {}) {
  const date = new Date(`${dateKey(value)}T00:00:00.000Z`);
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC', ...options }).format(date);
}

function addReportText(pdf, text, x, y, width, { size = 9, color = REPORT_COLORS.plum, bold = false, lineGap = 1 } = {}) {
  pdf.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(size).fillColor(color)
    .text(text, x, y, { width, lineGap });
}

function reportTextHeight(pdf, text, width, size = 9) {
  return pdf.font('Helvetica').fontSize(size).heightOfString(text, { width, lineGap: 1 });
}

function drawContinuationHeader(pdf, margin, contentWidth) {
  const y = 24;
  addReportText(pdf, 'SHECYCLE  |  PERIOD REPORT', margin, y, contentWidth, { size: 8, color: REPORT_COLORS.rose, bold: true });
  pdf.moveTo(margin, y + 15).lineTo(margin + contentWidth, y + 15).lineWidth(0.6).strokeColor(REPORT_COLORS.border).stroke();
  return y + 28;
}

function drawMetricCard(pdf, { x, y, width, label, value, note }) {
  const height = 58;
  pdf.roundedRect(x, y, width, height, 8).fillAndStroke(REPORT_COLORS.white, REPORT_COLORS.border);
  addReportText(pdf, label.toUpperCase(), x + 12, y + 9, width - 24, { size: 7, color: REPORT_COLORS.muted, bold: true });
  addReportText(pdf, value, x + 12, y + 22, width - 24, { size: 13, color: REPORT_COLORS.plum, bold: true });
  addReportText(pdf, note, x + 12, y + 42, width - 24, { size: 7, color: REPORT_COLORS.muted });
  return height;
}

function buildPeriodCardData(record, index, records) {
  const previous = records[index - 1];
  const cycleLength = previous
    ? daysBetween(new Date(previous.startDate), new Date(record.startDate))
    : null;
  const symptoms = record.symptoms?.length ? record.symptoms.join(', ') : 'None recorded';
  const details = [
    `Severity: ${record.symptomSeverity || 'Not recorded'}`,
    `Symptom date: ${record.symptomDate ? reportDate(record.symptomDate) : 'Not recorded'}`,
  ].join('  |  ');
  const notes = record.notes?.trim() || '';
  return {
    title: `Period record ${index + 1}`,
    dateLine: `Start: ${reportDate(record.startDate)}    |    End: ${record.endDate ? reportDate(record.endDate) : 'Ongoing'}`,
    cycleLine: [
      `Duration: ${record.duration ? `${record.duration} days` : 'Not completed'}`,
      `Cycle length: ${cycleLength === null ? 'First record' : `${cycleLength} days`}`,
      `Flow: ${record.flowIntensity ? `${record.flowIntensity[0].toUpperCase()}${record.flowIntensity.slice(1)}` : 'Not recorded'}`,
    ].join('    |    '),
    symptomsLine: `Symptoms: ${symptoms}`,
    detailsLine: details,
    notesLine: notes ? `Notes: ${notes}` : '',
  };
}

function measurePeriodCard(pdf, data, contentWidth) {
  const innerWidth = contentWidth - 24;
  const symptomsHeight = reportTextHeight(pdf, data.symptomsLine, innerWidth, 8.5);
  const notesHeight = data.notesLine ? reportTextHeight(pdf, data.notesLine, innerWidth, 8.5) : 0;
  return {
    innerWidth,
    symptomsHeight,
    notesHeight,
    height: 10 + 12 + 6 + 12 + 4 + 12 + 6 + 1 + 6 + symptomsHeight + 4 + 10 + (data.notesLine ? 5 + notesHeight : 0) + 10,
  };
}

function drawPeriodCard(pdf, data, dimensions, x, y, contentWidth) {
  const { innerWidth, symptomsHeight } = dimensions;
  const cardHeight = dimensions.height;
  const left = x + 12;
  let textY = y + 10;

  pdf.roundedRect(x, y, contentWidth, cardHeight, 8).fillAndStroke(REPORT_COLORS.pale, REPORT_COLORS.border);
  addReportText(pdf, data.title, left, textY, innerWidth, { size: 9, color: REPORT_COLORS.rose, bold: true });
  textY += 18;
  addReportText(pdf, data.dateLine, left, textY, innerWidth, { size: 8.5 });
  textY += 16;
  addReportText(pdf, data.cycleLine, left, textY, innerWidth, { size: 8 });
  textY += 18;
  pdf.moveTo(left, textY - 4).lineTo(x + contentWidth - 12, textY - 4).lineWidth(0.5).strokeColor(REPORT_COLORS.border).stroke();
  addReportText(pdf, data.symptomsLine, left, textY, innerWidth, { size: 8.5 });
  textY += symptomsHeight + 4;
  addReportText(pdf, data.detailsLine, left, textY, innerWidth, { size: 7.5, color: REPORT_COLORS.muted });
  textY += 14;
  if (data.notesLine) addReportText(pdf, data.notesLine, left, textY, innerWidth, { size: 8.5, color: REPORT_COLORS.muted });
  return cardHeight;
}

export async function getNextPeriod(req, res) {
  const records = await PeriodRecord.find({ userId: req.user.id }).sort({ startDate: 1 }).lean();
  const summary = buildCycleSummary(records);
  res.json({ success: true, prediction: { nextPeriodDate: summary.nextPeriodDate, daysUntilExpected: summary.daysUntilExpected, confidence: summary.confidence, confidenceNote: summary.confidenceNote, status: summary.status } });
}

export async function getCycleSummary(req, res) {
  const records = await PeriodRecord.find({ userId: req.user.id }).sort({ startDate: 1 }).lean();
  res.json({ success: true, summary: buildCycleSummary(records) });
}

export async function downloadPeriodReport(req, res) {
  const [user, records] = await Promise.all([
    User.findById(req.user.id).lean(),
    PeriodRecord.find({ userId: req.user.id }).sort({ startDate: 1 }).lean(),
  ]);
  if (!records.length) return res.status(400).json({ success: false, message: 'Add at least one period record before downloading a report.' });

  const summary = buildCycleSummary(records);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'attachment; filename="shecycle-period-report.pdf"');
  const pdf = new PDFDocument({ margin: 42, size: 'A4', compress: false, info: { Title: 'SheCycle Period Report', Author: user?.name || 'SheCycle User' } });
  pdf.pipe(res);
  const margin = 42;
  const contentWidth = pdf.page.width - margin * 2;
  const gap = 10;
  const metricWidth = (contentWidth - gap) / 2;
  let y = margin;

  pdf.roundedRect(margin, y, contentWidth, 88, 10).fill(REPORT_COLORS.pale);
  addReportText(pdf, 'SHECYCLE  |  PERSONAL CYCLE REPORT', margin + 16, y + 13, contentWidth - 32, { size: 8, color: REPORT_COLORS.rose, bold: true });
  addReportText(pdf, 'Period & cycle summary', margin + 16, y + 30, contentWidth - 32, { size: 20, color: REPORT_COLORS.plum, bold: true });
  addReportText(pdf, `Prepared for: ${user?.name || 'SheCycle user'}`, margin + 16, y + 64, metricWidth, { size: 8, color: REPORT_COLORS.muted });
  addReportText(pdf, `Generated: ${reportDate(new Date())}`, margin + 16 + metricWidth + gap, y + 64, metricWidth, { size: 8, color: REPORT_COLORS.muted });
  y += 104;

  addReportText(pdf, 'Cycle summary', margin, y, contentWidth, { size: 13, bold: true });
  y += 21;
  const metrics = [
    { label: 'Recorded periods', value: `${records.length}`, note: 'Saved period records' },
    { label: 'Average cycle length', value: summary.averageCycleLength ? `${summary.averageCycleLength} days` : 'Not enough data', note: `${summary.cycleCount} valid recent cycle${summary.cycleCount === 1 ? '' : 's'}` },
    { label: 'Average period duration', value: summary.averagePeriodDuration ? `${summary.averagePeriodDuration} days` : 'Not enough data', note: 'Completed periods only' },
    { label: 'Next estimated period', value: summary.nextPeriodDate ? reportDate(summary.nextPeriodDate) : 'Not available', note: 'Estimate, not a guaranteed date' },
  ];
  metrics.forEach((metric, index) => {
    const row = Math.floor(index / 2);
    const column = index % 2;
    drawMetricCard(pdf, { ...metric, x: margin + column * (metricWidth + gap), y: y + row * 68, width: metricWidth });
  });
  y += 136;

  const confidence = `Estimate confidence: ${summary.confidence === 'none' ? 'Not available' : `${summary.confidence[0].toUpperCase()}${summary.confidence.slice(1)}`}. ${summary.confidenceNote}`;
  const confidenceHeight = reportTextHeight(pdf, confidence, contentWidth, 8);
  addReportText(pdf, confidence, margin, y, contentWidth, { size: 8, color: REPORT_COLORS.muted });
  y += confidenceHeight + 17;

  addReportText(pdf, 'Recorded period history', margin, y, contentWidth, { size: 13, bold: true });
  y += 21;
  for (const [index, record] of records.entries()) {
    const data = buildPeriodCardData(record, index, records);
    const dimensions = measurePeriodCard(pdf, data, contentWidth);
    if (y + dimensions.height > pdf.page.height - margin) {
      pdf.addPage();
      y = drawContinuationHeader(pdf, margin, contentWidth);
    }
    y += drawPeriodCard(pdf, data, dimensions, margin, y, contentWidth) + 9;
  }

  const disclaimer = 'This report includes only records saved to your authenticated account. Cycle and next-period dates are estimates, not medical guarantees or diagnoses. Seek professional medical advice for health concerns.';
  const disclaimerHeight = reportTextHeight(pdf, disclaimer, contentWidth - 24, 8);
  const disclaimerBoxHeight = disclaimerHeight + 24;
  if (y + disclaimerBoxHeight > pdf.page.height - margin) {
    pdf.addPage();
    y = drawContinuationHeader(pdf, margin, contentWidth);
  }
  pdf.roundedRect(margin, y, contentWidth, disclaimerBoxHeight, 8).fill(REPORT_COLORS.pale);
  addReportText(pdf, disclaimer, margin + 12, y + 12, contentWidth - 24, { size: 8, color: REPORT_COLORS.muted });
  pdf.end();
}
