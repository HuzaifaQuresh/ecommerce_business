import { test } from "node:test";
import assert from "node:assert/strict";
import {
  extractEmailAttachments,
  readableEmailBody,
  safeAttachmentName,
} from "../src/lib/email-text";

const pdfB64 = Buffer.from("%PDF-1.4 hello").toString("base64");
const pngB64 = Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]).toString("base64");

const gmailStyle = [
  "From: Ali <ali@example.com>",
  "To: info@smartzone.pk",
  "Subject: Quote",
  "MIME-Version: 1.0",
  'Content-Type: multipart/mixed; boundary="mix"',
  "",
  "--mix",
  'Content-Type: multipart/alternative; boundary="alt"',
  "",
  "--alt",
  'Content-Type: text/plain; charset="UTF-8"',
  "",
  "Please see the attached files.",
  "--alt",
  'Content-Type: text/html; charset="UTF-8"',
  "",
  "<p>Please see the attached files.</p>",
  "--alt--",
  "--mix",
  'Content-Type: application/pdf; name="Order list.pdf"',
  'Content-Disposition: attachment; filename="Order list.pdf"',
  "Content-Transfer-Encoding: base64",
  "",
  pdfB64,
  "--mix",
  "Content-Type: image/png; name=photo.png",
  "Content-Disposition: inline; filename=photo.png",
  "Content-Transfer-Encoding: base64",
  "Content-ID: <ii_1>",
  "",
  pngB64,
  "--mix",
  "Content-Type: text/plain; name=notes.txt",
  "Content-Disposition: attachment; filename*=UTF-8''r%C3%A9sum%C3%A9%20notes.txt",
  "",
  "attached text file",
  "--mix--",
  "",
].join("\r\n");

test("finds every attached file with name, type and bytes", () => {
  const files = extractEmailAttachments(gmailStyle);
  assert.deepEqual(
    files.map((f) => [f.name, f.type]),
    [
      ["Order list.pdf", "application/pdf"],
      ["photo.png", "image/png"],
      ["résumé notes.txt", "text/plain"],
    ],
  );
  assert.equal(Buffer.from(files[0].bytes).toString(), "%PDF-1.4 hello");
  assert.deepEqual([...files[1].bytes], [0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);
  assert.equal(Buffer.from(files[2].bytes).toString(), "attached text file");
});

test("message text stays the message, not the attached .txt", () => {
  assert.equal(readableEmailBody(gmailStyle), "Please see the attached files.");
});

test("plain email without files has no attachments", () => {
  const raw = "From: a@b.com\r\nContent-Type: text/plain\r\n\r\nHello";
  assert.equal(extractEmailAttachments(raw).length, 0);
});

test("encoded-word file names are decoded", () => {
  const raw = [
    "Content-Type: multipart/mixed; boundary=b",
    "",
    "--b",
    "Content-Type: text/plain",
    "",
    "hi",
    "--b",
    "Content-Type: application/octet-stream",
    'Content-Disposition: attachment; filename="=?UTF-8?B?2YHYp9im2YQucGRm?="',
    "Content-Transfer-Encoding: base64",
    "",
    pdfB64,
    "--b--",
  ].join("\r\n");
  assert.equal(extractEmailAttachments(raw)[0]?.name, "فائل.pdf");
});

test("unsafe names are cleaned", () => {
  assert.equal(safeAttachmentName("../../etc/passwd"), "passwd");
  assert.equal(safeAttachmentName("C:\\Users\\x\\bad\u0001.exe"), "bad.exe");
  assert.equal(safeAttachmentName(""), "attachment");
  assert.ok(safeAttachmentName("a".repeat(300) + ".pdf").endsWith(".pdf"));
});
