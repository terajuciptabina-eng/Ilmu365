import { execFileSync } from "node:child_process";
import { writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const bucket="ilmu365-staging-private-books";
const objectKey="staging-fixtures/ilmu365-staging-sample.pdf";
const bookId="00000000-0000-4000-8000-000000000365";
const pdfPath=join(tmpdir(),"ilmu365-staging-sample.pdf");
const sqlPath=join(tmpdir(),"ilmu365-staging-seed.sql");

function makePdf(){
 const objects=[
  "<< /Type /Catalog /Pages 2 0 R >>",
  "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
  "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
  "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  (() => { const stream="BT /F1 22 Tf 72 760 Td (ILMU365 STAGING TEST PDF) Tj 0 -34 Td /F1 12 Tf (Private R2 access verification only.) Tj ET\\n"; return "<< /Length "+Buffer.byteLength(stream,"binary")+" >>\\nstream\\n"+stream+"endstream"; })()
 ];
 let pdf="%PDF-1.4\n",offsets=[0];
 for(let i=0;i<objects.length;i++){offsets.push(Buffer.byteLength(pdf,"binary"));pdf+=(i+1)+" 0 obj\n"+objects[i]+"\nendobj\n";}
 const xref=Buffer.byteLength(pdf,"binary");
 pdf+="xref\n0 "+(objects.length+1)+"\n0000000000 65535 f \n";
 for(let i=1;i<offsets.length;i++)pdf+=String(offsets[i]).padStart(10,"0")+" 00000 n \n";
 pdf+="trailer\n<< /Size "+(objects.length+1)+" /Root 1 0 R >>\nstartxref\n"+xref+"\n%%EOF\n";
 return Buffer.from(pdf,"binary");
}
await writeFile(pdfPath,makePdf());
execFileSync("npx",["wrangler","r2","object","put",bucket+"/"+objectKey,"--file",pdfPath,"--content-type","application/pdf","--remote","--config","wrangler.staging.jsonc"],{stdio:"inherit"});
const sql=`
INSERT OR IGNORE INTO books (
 id,slug,title,author,category_slug,description,price_minor,price_set,is_featured,currency,
 cover_path,sample_path,status,rights_confirmed,editorial_approved,editorial_notes,created_by,
 published_at,private_ebook_key,ebook_uploaded_at
) VALUES (
 '${bookId}','ilmu365-staging-test-book','ILMU365 Staging Test Book','ILMU365 QA',
 'teknologi-dan-kecerdasan-buatan',
 'Buku fixture untuk menguji checkout, pembayaran simulasi, My Library dan akses PDF dalam persekitaran staging sahaja.',
 100,1,0,'MYR',NULL,NULL,'published',0,0,'Fixture ujian staging; bukan penerbitan katalog Production.',
 'ILMU365 staging test fixture',strftime('%Y-%m-%dT%H:%M:%fZ','now'),
 '${objectKey}',strftime('%Y-%m-%dT%H:%M:%fZ','now')
);
UPDATE books SET title='ILMU365 Staging Test Book',author='ILMU365 QA',
 category_slug='teknologi-dan-kecerdasan-buatan',
 description='Buku fixture untuk menguji checkout, pembayaran simulasi, My Library dan akses PDF dalam persekitaran staging sahaja.',
 price_minor=100,price_set=1,status='published',private_ebook_key='${objectKey}',
 published_at=COALESCE(published_at,strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
 WHERE id='${bookId}';
INSERT INTO admin_audit(id,actor_email,action,resource_type,resource_id,details_json)
 SELECT lower(hex(randomblob(16))),'staging-fixture@ilmu365.invalid','book.god_mode_override','book','${bookId}',
 '{"from_status":"draft","to_status":"published","reason":"Staging-only synthetic fixture"}'
 WHERE NOT EXISTS (SELECT 1 FROM admin_audit WHERE resource_id='${bookId}' AND action='book.god_mode_override');
`;
await writeFile(sqlPath,sql);
execFileSync("npx",["wrangler","d1","execute","ilmu365-staging-db","--remote","--file",sqlPath,"--config","wrangler.staging.jsonc"],{stdio:"inherit"});
console.log("Staging-only sample book and private PDF fixture seeded. No Production resources were accessed.");
