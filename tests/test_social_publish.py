import importlib.util
import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
spec = importlib.util.spec_from_file_location('social', Path(__file__).resolve().parents[1]/'scripts/social_publish.py')
s = importlib.util.module_from_spec(spec)
spec.loader.exec_module(s)

class SocialTests(unittest.TestCase):
    def test_manual_never_backfills(self):
        with patch.dict(os.environ, {'GITHUB_EVENT_NAME': 'workflow_dispatch'}, clear=True):
            self.assertEqual(s.candidates(), [])
    def test_live_requires_gate_main_and_push(self):
        with patch.dict(os.environ, {'SOCIAL_MODE': 'publish'}, clear=True), patch.object(s, 'request') as req:
            with self.assertRaises(s.APIError): s.main()
            req.assert_not_called()
    def test_baseline_and_only_added(self):
        with tempfile.TemporaryDirectory() as root:
            root = Path(root)
            (root/'.github').mkdir()
            (root/'posts').mkdir()
            for name in ['old.html', 'new.html']: (root/'posts'/name).write_text('<h1>Article</h1>')
            (root/'.github/social-baseline.json').write_text('["posts/old.html"]')
            with patch.object(s,'ROOT',root), patch.dict(os.environ,{'GITHUB_EVENT_NAME':'push','GITHUB_EVENT_BEFORE':'abc','GITHUB_SHA':'def'}), patch.object(s.subprocess,'check_output',return_value='posts/old.html\nposts/new.html\nposts/deep/no.html\n') as diff:
                self.assertEqual(s.candidates(),[root/'posts/new.html'])
                self.assertIn('--diff-filter=A',diff.call_args.args[0])
    def test_metadata_parser(self):
        a=s.Article(); a.feed('<meta name="description" content="A &amp; B"><h1>Hello <em>world</em></h1>')
        self.assertEqual(a.title,'Hello world'); self.assertEqual(a.description,'A & B')
    def test_pending_saved_before_write_and_blocks_retry(self):
        ledger={}; states=[]
        def save(value): states.append(json.loads(json.dumps(value)))
        with patch.object(s,'text_for'), patch.object(s,'save',side_effect=save), patch.object(s,'threads',side_effect=s.APIError('timeout')) as post:
            with self.assertRaises(s.APIError): s.publish_once(ledger,'post','threads',s.Article(),s.SITE)
            self.assertEqual(states[0]['post']['threads']['status'],'pending')
            s.publish_once(ledger,'post','threads',s.Article(),s.SITE)
            self.assertEqual(post.call_count,1)
    def test_state_save_failure_prevents_write(self):
        with patch.object(s,'text_for'), patch.object(s,'save',side_effect=RuntimeError()), patch.object(s,'threads') as post:
            with self.assertRaises(RuntimeError): s.publish_once({},'post','threads',s.Article(),s.SITE)
            post.assert_not_called()
    def test_failed_request_does_not_expose_credentials(self):
        from urllib.error import HTTPError
        with patch('urllib.request.OpenerDirector.open',side_effect=HTTPError('https://api.test?secret=value',401,'private-token',{},None)):
            with self.assertRaises(s.APIError) as error: s.request('https://api.test')
            self.assertNotIn('private-token',str(error.exception))
            self.assertNotIn('secret',str(error.exception))
    def test_description_and_link_fit(self):
        article = s.Article()
        article.title = 'Title'
        article.description = 'Description ' * 150
        url = s.SITE + '/posts/example.html'
        text = s.text_for(article, url)
        self.assertIn('Description', text)
        self.assertTrue(text.endswith(url))
        self.assertLessEqual(len(text), 500)

    def test_wrong_account_stops_publication(self):
        with patch.dict(os.environ, {'THREADS_ACCESS_TOKEN': 'dummy'}), patch.object(s, 'request', return_value={'username': 'another', 'id': '123'}) as api:
            with self.assertRaises(s.APIError):
                s.profile()
            self.assertEqual(api.call_count, 1)
            self.assertIn('/me?', api.call_args.args[0])

    def test_threads_uploads_featured_image_with_article_link(self):
        from urllib.parse import parse_qs
        path = s.ROOT / 'posts/instagram-parent-sextortion-alerts-2026.html'
        article = s.Article()
        article.feed(path.read_text())
        self.assertEqual(article.image, '../assets/images/instagram-parent-sextortion-alerts-2026.svg')
        url = s.SITE + '/posts/' + path.name
        article.media_path = Path('.github/threads-media/example.jpg')
        with patch.object(s, 'profile', return_value=('123', {})), patch.object(s.subprocess, 'check_output', return_value='abc'), patch.object(s, 'request', side_effect=[{'id':'1'}, {'status':'FINISHED'}, {'id':'2'}]) as api:
            self.assertEqual(s.threads(article, url), '2')
            form = parse_qs(api.call_args_list[0].args[1].decode())
            self.assertEqual(form['media_type'], ['IMAGE'])
            self.assertTrue(form['image_url'][0].endswith('/abc/.github/threads-media/example.jpg'))
            self.assertEqual(form['alt_text'], [article.image_alt])
            self.assertIn(url, form['text'][0])

    def test_renders_core_feature_art_as_jpeg(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / '.github').mkdir()
            (root / 'assets/images').mkdir(parents=True)
            for name in ['instagram-parent-sextortion-alerts-2026', 'micron-mobile-nand-exit-2026']:
                path = s.ROOT / 'posts' / (name + '.html')
                article = s.Article()
                article.feed(path.read_text())
                source = (path.parent / article.image).resolve()
                (root / 'assets/images' / source.name).write_bytes(source.read_bytes())
                with patch.object(s, 'ROOT', root):
                    output = s.prepare_image(article, s.SITE + '/posts/' + path.name, path)
                self.assertTrue((root / output).read_bytes().startswith(bytes.fromhex('ffd8ff')))
