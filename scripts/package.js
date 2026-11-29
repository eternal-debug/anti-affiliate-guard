#!/usr/bin/env node
/**
 * Production Store Packager for Anti-Affiliate Guard
 * 1. Validates manifest.json & Chrome Web Store constraints
 * 2. Runs unit & integration test suite (test/run-tests.js)
 * 3. Creates a clean dist/anti-affiliate-guard-v<version>.zip containing ONLY runtime files
 * 4. Verifies archive integrity and absence of test/dev artifacts
 */

'use strict';

const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const RUNTIME_ENTRIES = [
  'manifest.json',
  '_locales',
  'background',
  'content',
  'data',
  'icons',
  'popup'
];

function validateManifest() {
  const manifestPath = path.join(ROOT, 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

  assert.strictEqual(manifest.manifest_version, 3, 'manifest_version must be 3');
  assert(manifest.name && manifest.name.length <= 75, 'name must be <= 75 chars');
  assert(manifest.description && manifest.description.length <= 132,
    `CWS description must be <= 132 chars (got ${manifest.description.length})`);
  assert.strictEqual(manifest.default_locale, 'vi', 'default_locale must be vi');
  for (const loc of ['vi', 'en']) {
    const msgPath = path.join(ROOT, '_locales', loc, 'messages.json');
    assert(fs.existsSync(msgPath), `Missing locale file: ${msgPath}`);
    const msgs = JSON.parse(fs.readFileSync(msgPath, 'utf8'));
    const desc = msgs.extDescription && msgs.extDescription.message;
    assert(desc && desc.length <= 132, `Locale ${loc} extDescription must be <= 132 chars (got ${desc ? desc.length : 0})`);
  }
  assert(!manifest.web_accessible_resources, 'web_accessible_resources should not expose internal files');
  assert(!manifest.host_permissions, 'Unnecessary host_permissions should be omitted');
  assert(manifest.content_security_policy && manifest.content_security_policy.extension_pages,
    'Explicit extension_pages CSP recommended');

  for (const sz of ['16', '32', '48', '128']) {
    assert(manifest.icons && manifest.icons[sz], `Missing icons.${sz}`);
    assert(manifest.action && manifest.action.default_icon && manifest.action.default_icon[sz],
      `Missing action.default_icon.${sz}`);
    const iconFile = path.join(ROOT, manifest.icons[sz]);
    assert(fs.existsSync(iconFile), `Icon file missing: ${manifest.icons[sz]}`);
  }

  return manifest;
}

function runTests() {
  console.log('Running unit & integration test suite...');
  execFileSync(process.execPath, [path.join(ROOT, 'test/run-tests.js')], {
    cwd: ROOT,
    stdio: 'inherit'
  });
}

function buildZip(version) {
  const distDir = path.join(ROOT, 'dist');
  fs.mkdirSync(distDir, { recursive: true });
  const zipName = `anti-affiliate-guard-v${version}.zip`;
  const zipPath = path.join(distDir, zipName);
  if (fs.existsSync(zipPath)) fs.unlinkSync(zipPath);

  const pyScript = `
import os, zipfile, sys

root = sys.argv[1]
zip_path = sys.argv[2]
entries = sys.argv[3:]

with zipfile.ZipFile(zip_path, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
    for entry in entries:
        full = os.path.join(root, entry)
        if os.path.isfile(full):
            zf.write(full, entry.replace(os.sep, '/'))
        elif os.path.isdir(full):
            for dirpath, _, filenames in os.walk(full):
                for fn in sorted(filenames):
                    fp = os.path.join(dirpath, fn)
                    rel = os.path.relpath(fp, root).replace(os.sep, '/')
                    zf.write(fp, rel)

with zipfile.ZipFile(zip_path, 'r') as zf:
    names = zf.namelist()
    bad = [n for n in names if n.startswith('test/') or n.startswith('scripts/') or n.endswith('.pdf') or n.startswith('.')]
    if bad:
        raise RuntimeError(f'Disallowed files in package: {bad}')
    print(f'Verified {len(names)} files in {os.path.basename(zip_path)}')
    for n in names:
        print(f'  + {n}')
`;

  execFileSync('python', ['-c', pyScript, ROOT, zipPath, ...RUNTIME_ENTRIES], {
    cwd: ROOT,
    stdio: 'inherit'
  });

  const sizeKb = (fs.statSync(zipPath).size / 1024).toFixed(1);
  console.log(`\nPackage ready: ${zipPath} (${sizeKb} KB)`);
}

function main() {
  const manifest = validateManifest();
  console.log(`Validated manifest.json v${manifest.version} (desc: ${manifest.description.length} chars)`);
  runTests();
  buildZip(manifest.version);
}

main();
