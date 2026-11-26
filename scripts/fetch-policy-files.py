#!/usr/bin/env python3
"""Download the reviewed policy catalog; never infer or change calculator parameters."""
import argparse
import concurrent.futures
import datetime
import hashlib
import json
from pathlib import Path
import urllib.request

ROOT = Path(__file__).resolve().parents[1]


def download(source, destination):
    record = {**source, 'attempts': []}
    for candidate in source['downloads']:
        url = candidate['url']
        try:
            request = urllib.request.Request(url, headers={'User-Agent': 'SalaryPolicyArchive/1.0'})
            with urllib.request.urlopen(request, timeout=20) as response:
                body = response.read(10 * 1024 * 1024 + 1)
                final_url = response.url
                content_type = response.headers.get('Content-Type', '')
            if len(body) > 10 * 1024 * 1024:
                raise ValueError('文件超过 10 MiB 限制')
            is_pdf = body.startswith(b'%PDF-')
            if candidate.get('format') == 'pdf' and not is_pdf:
                raise ValueError('返回内容不是 PDF')
            if not is_pdf:
                text = body.decode('utf-8', errors='replace')
                if len(body) < 800 or not any(word in text for word in source['expectedText']):
                    raise ValueError('未找到政策正文关键词，可能是拦截页或空壳页面')
            digest = hashlib.sha256(body).hexdigest()
            filename = source['id'] + '-' + digest[:12] + ('.pdf' if is_pdf else '.html')
            (destination / filename).write_bytes(body)
            record.update(status='downloaded', file=filename, sha256=digest, bytes=len(body),
                          downloadedFrom=url, finalUrl=final_url, contentType=content_type,
                          sourceKind=candidate['kind'])
            record['attempts'].append({'url': url, 'status': 'downloaded'})
            return record
        except Exception as error:
            record['attempts'].append({'url': url, 'status': 'failed', 'error': str(error)})
    record['status'] = 'failed'
    return record


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--date', default=datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=8))).date().isoformat())
    args = parser.parse_args()
    date = datetime.date.fromisoformat(args.date).isoformat()
    destination = ROOT / 'docs' / 'policies' / date
    destination.mkdir(parents=True, exist_ok=True)
    catalog = json.loads((ROOT / 'docs' / 'policies' / 'sources.json').read_text())
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        results = list(pool.map(lambda entry: download(entry, destination), catalog))
    manifest = {'retrievedOn': date, 'scope': '杭州新增政策、全国个税规则及广东养老增量复核', 'sources': results}
    (destination / 'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n')
    for result in results:
        print(f"{result['status']}: {result['id']} ({result.get('sourceKind', '无文件')})")
    failures = sum(result['status'] == 'failed' for result in results)
    print(f'已下载 {len(results) - failures}/{len(results)}；失败及转载来源详见 {destination / "manifest.json"}')
    return 1 if failures else 0


if __name__ == '__main__':
    raise SystemExit(main())
