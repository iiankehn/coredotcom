#!/usr/bin/env python3
"""CORE social clients. Safe by default; no automatic backfill or POST retries."""
from html.parser import HTMLParser
import json
import os
from pathlib import Path
import subprocess
import sys
import time
from urllib.error import HTTPError
from urllib.parse import quote, urlencode, urljoin, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

ROOT = Path(__file__).resolve().parents[1]
LEDGER = ROOT / '.github/social-published.json'
SITE = 'https://core.iiankehn.com'
class Article(HTMLParser):
    def __init__(self):
        super().__init__()
        self.title = self.description = ''
        self.in_h1 = False
        self.canonical = ''
        self.in_feature = False
        self.image = ''
        self.image_alt = ''
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'figure':
            self.in_feature = 'article-image' in attrs.get('class', '').split()
        if tag == 'img' and self.in_feature and not self.image:
            self.image = attrs.get('src', '')
            self.image_alt = attrs.get('alt', '')
        if tag == 'link' and 'canonical' in attrs.get('rel','').lower().split():
            self.canonical = attrs.get('href','')
        if tag == 'meta' and attrs.get('name') == 'description':
            self.description = attrs.get('content', '')
        if tag == 'h1': self.in_h1 = True
    def handle_endtag(self, tag):
        if tag == 'figure': self.in_feature = False
        if tag == 'h1': self.in_h1 = False
    def handle_data(self, data):
        if self.in_h1: self.title += data

class APIError(RuntimeError):
    pass

class NoRedirects(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        raise APIError('API redirect refused')

def request(url, data=None, headers=None, method=None):
    # Tokens never appear in URLs or diagnostic output. Never retry a write.
    payload = json.dumps(data).encode() if isinstance(data, (dict, list)) else data
    req = Request(url, data=payload, headers=headers or {}, method=method)
    if isinstance(data, (dict, list)): req.add_header('Content-Type', 'application/json')
    try:
        with build_opener(NoRedirects).open(req, timeout=35) as response:
            return json.loads(response.read())
    except HTTPError as exc:
        raise APIError(f'HTTP {exc.code}; check account permissions, expiry and API quota') from None
    except Exception:
        raise APIError('API response unavailable or invalid; reconcile before retrying writes') from None

def profile():
    token = os.environ['THREADS_ACCESS_TOKEN'].strip()
    auth = {'Authorization': 'Bearer ' + token}
    result = request('https://graph.threads.net/v1.0/me?fields=id,username', headers=auth)
    if result.get('username', '').casefold() != 'iianakehn' or not str(result.get('id', '')).isdigit():
        raise APIError('Unexpected Threads account')
    return str(result['id']), auth

def text_for(article, url):
    title = ' '.join(article.title.split())
    description = ' '.join(article.description.split())
    if not title or not description:
        raise APIError('Missing article metadata')
    space = 500 - len(url) - 4
    if space < 40:
        raise APIError('Article URL too long')
    title = title[:space-20]
    description = description[:space-len(title)]
    return '\n\n'.join([title, description, url])

def public_article(path):
    url = SITE + '/' + path.relative_to(ROOT).as_posix()
    expected = Article()
    expected.feed(path.read_text())
    for attempt in range(12):
        try:
            with build_opener(NoRedirects).open(url, timeout=15) as response:
                if response.status != 200 or response.headers.get_content_type() != 'text/html':
                    raise APIError('Page is unavailable')
                article = Article()
                article.feed(response.read(4_000_000).decode())
            if expected.title and article.title == expected.title and article.description == expected.description:
                if article.canonical and article.canonical != url:
                    raise APIError('Canonical URL mismatch')
                if not expected.image or article.image != expected.image:
                    raise APIError('Featured image missing or awaiting deployment')
                return article, url
        except (OSError, APIError):
            pass
        if attempt < 11:
            time.sleep(10)
    raise APIError('Published article could not be verified')

def prepare_image(article, url, path):
    image_url = urljoin(url, article.image)
    if not article.image or not image_url.startswith(SITE + '/assets/images/'):
        raise APIError('Expected a CORE article illustration')
    source = (ROOT / urlsplit(image_url).path.lstrip('/')).resolve()
    if not source.is_relative_to((ROOT / 'assets/images').resolve()) or source.suffix.lower() not in {
        '.svg', '.png', '.jpg', '.jpeg', '.webp'
    }:
        raise APIError('Unsupported article illustration')
    target = ROOT / '.github/threads-media' / (path.stem + '.jpg')
    target.parent.mkdir(exist_ok=True)
    env = {'PATH': os.environ['PATH']}
    raster = None
    image_input = str(source) + '[0]'
    if source.suffix.lower() == '.svg':
        raster = subprocess.run(['rsvg-convert', '--width', '1800', '--height', '1800',
                                 '--keep-aspect-ratio'], input=source.read_bytes(),
                                stdout=subprocess.PIPE, check=True, timeout=60, env=env).stdout
        image_input = 'png:-'
    subprocess.run(['convert', image_input, '-auto-orient', '-thumbnail', '1800x1800>',
                    '-background', 'white', '-alpha', 'remove', '-colorspace', 'sRGB',
                    '-strip', '-quality', '88', str(target)], check=True, timeout=60,
                   input=raster, env=env)
    return target.relative_to(ROOT)

def threads(article, url):
    uid, auth = profile()
    base = 'https://graph.threads.net/v1.0/'
    # The pending ledger commit also publishes the rendered artwork.
    revision = subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=ROOT, text=True).strip()
    image_url = f'https://raw.githubusercontent.com/iiankehn/coredotcom/{revision}/{quote(article.media_path.as_posix())}'
    form = urlencode({'media_type': 'IMAGE', 'image_url': image_url,
                      'alt_text': article.image_alt, 'text': text_for(article, url)}).encode()
    container = request(base+quote(uid, safe='')+'/threads', form,
                        {**auth, 'Content-Type': 'application/x-www-form-urlencoded'}, 'POST')['id']
    for _ in range(10):
        status = request(base+quote(container, safe='')+'?fields=status,error_message', headers=auth)
        if status.get('status') == 'FINISHED': break
        if status.get('status') in ('ERROR', 'EXPIRED'): raise APIError('Threads container failed')
        time.sleep(2)
    else: raise APIError('Threads container not ready; reconcile before retry')
    return request(base+quote(uid, safe='')+'/threads_publish',
                   urlencode({'creation_id': container}).encode(),
                   {**auth, 'Content-Type': 'application/x-www-form-urlencoded'}, 'POST')['id']

def save(ledger):
    temporary = LEDGER.with_suffix('.tmp')
    temporary.write_text(json.dumps(ledger, indent=2, sort_keys=True)+'\n')
    temporary.replace(LEDGER)
    if os.getenv('LEDGER_COMMIT') == 'true':
        # Persist intent BEFORE sending, success AFTER. Unknown writes never auto-retry.
        for args in (['add', '.github/social-published.json'],
                     ['commit', '-m', 'chore: persist social publishing state [skip ci]'],
                     ['push', 'origin', 'HEAD:main']):
            subprocess.run(['git', *args], cwd=ROOT, check=True, capture_output=True)

def publish_once(ledger, key, platform, article, url):
    if platform in ledger.get(key, {}):
        print('Already recorded or needs reconciliation:', platform, key)
        return
    text_for(article, url)
    ledger.setdefault(key, {})[platform] = {'status': 'pending'}
    save(ledger)
    try:
        identifier = threads(article, url)
        ledger[key][platform] = {'status': 'published', 'id': identifier}
        save(ledger)
        print('Published:', platform, key)
    except Exception:
        # Pending is durable even if process terminates mid-request.
        raise APIError('Write incomplete; check platform and pending ledger before retrying') from None

def candidates():
    # Dispatch never scans history. Only added files from the push event qualify.
    if os.getenv('GITHUB_EVENT_NAME') != 'push': return []
    before, after = os.getenv('GITHUB_EVENT_BEFORE', ''), os.getenv('GITHUB_SHA', '')
    if not before or set(before) == {'0'} or not after: return []
    baseline = json.loads((ROOT/'.github/social-baseline.json').read_text())
    changed = subprocess.check_output(['git', 'diff', '--name-only', '--diff-filter=A',
                                      before, after, '--', 'posts/'], cwd=ROOT, text=True).splitlines()
    return [ROOT/p for p in changed if p.startswith('posts/') and p.endswith('.html')
            and len(Path(p).parts) == 2 and p not in baseline and (ROOT/p).is_file()]

def main():
    mode = os.getenv('SOCIAL_MODE', 'preview')
    if mode not in ('test', 'publish'):
        raise APIError('Unknown publishing mode')
    ledger = json.loads(LEDGER.read_text())
    if os.getenv('GITHUB_REF') != 'refs/heads/main':
        raise APIError('Main branch required')
    if mode == 'test':
        if os.getenv('GITHUB_EVENT_NAME') != 'workflow_dispatch':
            raise APIError('Manual authorization required')
        name = os.environ['ARTICLE']
        if Path(name).name != name or not name.endswith('.html'):
            raise APIError('Expected article filename')
        paths = [ROOT / 'posts' / name]
    else:
        if os.getenv('SOCIAL_PUBLISH_ENABLED') != 'true' or os.getenv('GITHUB_EVENT_NAME') != 'push':
            raise APIError('Publishing disabled')
        activation = os.environ['SOCIAL_ACTIVATION_SHA']
        if not any(entry.get('threads', {}).get('tested') for entry in ledger.values()):
            raise APIError('Successful publication test required')
        subprocess.run(['git','merge-base','--is-ancestor',activation,os.environ['GITHUB_EVENT_BEFORE']],check=True)
        paths = candidates()
    for path in paths:
        key = path.relative_to(ROOT).as_posix()
        if key in ledger:
            continue
        article, url = public_article(path)
        article.media_path = prepare_image(article, url, path)
        subprocess.run(['git', 'add', '--', article.media_path], cwd=ROOT, check=True)
        publish_once(ledger, key, 'threads', article, url)
        if mode == 'test':
            ledger[key]['threads']['tested'] = True
            save(ledger)

if __name__ == '__main__':
    try: main()
    except (APIError, ValueError, KeyError, subprocess.CalledProcessError):
        print('Social operation failed safely; review configuration or reconcile pending state.', file=sys.stderr)
        raise SystemExit(1)
