# 화면 흐름 시험(유튜브 응답은 모의). 실행: npm run build 뒤 python3 e2e/flow.py
import io, json, subprocess, sys, time, urllib.parse
from playwright.sync_api import sync_playwright, expect
from PIL import Image
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '4173', '-d', 'dist'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
TITLES = {'aaaaaaaaaaa': '김치 칼국수 만들기', 'bbbbbbbbbbb': '제주 여행 맛집 탐방', 'ccccccccccc': 'Pasta Basics'}
buf = io.BytesIO(); Image.new('RGB', (320, 180), (90, 130, 115)).save(buf, 'JPEG')
def yt(route):
    u = route.request.url
    if 'oembed' in u:
        vid = urllib.parse.parse_qs(urllib.parse.urlparse(urllib.parse.parse_qs(urllib.parse.urlparse(u).query)['url'][0]).query)['v'][0]
        route.fulfill(status=200, headers={'access-control-allow-origin': '*'}, content_type='application/json', body=json.dumps({'title': TITLES[vid], 'author_name': '채널A'}))
    elif 'ytimg' in u: route.fulfill(status=200, content_type='image/jpeg', body=buf.getvalue())
    else: route.fulfill(status=200, content_type='text/html', body='<p>player</p>')
errors = []
try:
    with sync_playwright() as p:
        expect.set_options(timeout=5000)
        b = p.chromium.launch()
        for name, size, ua in [('phone360', (360, 740), 'Mozilla/5.0 (Linux; Android 14) Mobile'), ('phone430', (430, 930), 'Mozilla/5.0 (Linux; Android 14) Mobile'), ('pc', (1280, 800), None)]:
            ctx = b.new_context(viewport={'width': size[0], 'height': size[1]}, **({'user_agent': ua} if ua else {}), service_workers='block')
            ctx.route(lambda u: 'youtube.com' in urllib.parse.urlparse(u).netloc or 'ytimg.com' in u, yt)
            pg = ctx.new_page(); pg.set_default_timeout(5000); pg.on('pageerror', lambda e: errors.append(str(e))); pg.on('console', lambda m: m.type == 'error' and errors.append(m.text))
            dlg = lambda: pg.get_by_role('dialog')
            tab = lambda t: pg.locator('.tabs:visible button', has_text=t).click()
            # 공유로 열기 → 담기 창이 채워지고 새 태그 만들기
            pg.goto('http://localhost:4173/?text=' + urllib.parse.quote('https://youtu.be/aaaaaaaaaaa?si=1'))
            expect(dlg().get_by_label('유튜브 주소')).to_have_value('https://youtu.be/aaaaaaaaaaa?si=1')
            assert '?' not in pg.url
            dlg().get_by_label('태그 찾기 또는 새 태그 이름').fill('요리'); dlg().get_by_role('button', name='새 태그 만들기').click()
            dlg().get_by_role('button', name='1개 담기').click()
            expect(pg.get_by_text('김치 칼국수 만들기')).to_be_visible()
            pg.get_by_role('button', name='＋ 담기').click()
            dlg().get_by_label('유튜브 주소').fill('https://youtu.be/bbbbbbbbbbb\nhttps://www.youtube.com/shorts/ccccccccccc')
            dlg().get_by_role('button', name='2개 담기').click()
            expect(pg.locator('.card')).to_have_count(3)
            pg.get_by_role('button', name='태그 없음', exact=True).click(); expect(pg.locator('.card')).to_have_count(2)
            # 닫기 요청(Esc·휴대폰 뒤로)은 화면이 아니라 입력 상자를 닫는다
            pg.get_by_role('button', name='＋ 담기').click(); expect(dlg()).to_be_visible()
            pg.keyboard.press('Escape'); expect(dlg()).to_have_count(0); expect(pg.locator('header h1')).to_have_text('보관함')
            assert pg.evaluate("typeof CloseWatcher === 'function'")
            # 태그: 하위 태그 만들고 영상에 달기
            tab('태그'); pg.locator('main .tree .name', has_text='요리').click()
            pg.get_by_role('button', name='＋ 하위 태그').click(); dlg().get_by_label('태그 이름').fill('양식'); dlg().get_by_role('button', name='확인').click()
            tab('보관함')
            pg.locator('.card', has_text='Pasta').get_by_role('button', name='태그·정보 고치기').click()
            dlg().get_by_role('button', name='전체 태그에서 고르기').click(); dlg().get_by_role('button', name='🏷 양식').click(); dlg().get_by_role('button', name='저장').click()
            tab('태그'); pg.locator('main .tree .name', has_text='요리').click(); expect(pg.locator('.card')).to_have_count(2)
            pg.screenshot(path=f'shots/{name}-tags.png')
            # 검색 → 결과 내 검색 → 조건 빼기
            tab('검색'); pg.get_by_role('button', name='태그 고르기').click(); pg.locator('main .chips button', has_text='요리').first.click(); pg.locator('main').get_by_role('button', name='검색', exact=True).click()
            expect(pg.locator('.card')).to_have_count(2)
            pg.get_by_label('결과 내 검색').check(); pg.get_by_label('검색어').fill('pasta'); pg.locator('main').get_by_role('button', name='검색', exact=True).click()
            expect(pg.locator('.card')).to_have_count(1)
            pg.screenshot(path=f'shots/{name}-search.png')
            pg.get_by_role('button', name='뒤로', exact=True).click(); expect(pg.locator('.card')).to_have_count(2)
            pg.get_by_role('button', name='앞으로').click(); expect(pg.locator('.card')).to_have_count(1)
            pg.get_by_role('button', name='맨 처음').click(); expect(pg.locator('header h1')).to_have_text('보관함')
            pg.get_by_role('button', name='맨 뒤').click(); expect(pg.locator('header h1')).to_have_text('검색')
            # 재생과 영상 이동, 브라우저 뒤로 = 닫기
            tab('보관함'); pg.locator('.card .thumb').first.click(); expect(pg.locator('.player')).to_be_visible()
            pg.get_by_role('button', name='마지막 영상').click(); expect(pg.locator('.player')).to_contain_text('3 / 3')
            pg.get_by_role('button', name='첫 영상').click(); expect(pg.locator('.player')).to_contain_text('1 / 3')
            pg.screenshot(path=f'shots/{name}-player.png')
            pg.go_back(); expect(pg.locator('.player')).to_have_count(0)
            # 기록: 그때 결과, 삭제
            tab('기록'); expect(pg.locator('.log')).to_have_count(2)
            pg.screenshot(path=f'shots/{name}-history.png')
            pg.locator('.log .open').first.click(); expect(pg.get_by_text('그때 저장된 결과')).to_be_visible()
            tab('기록'); pg.get_by_role('button', name='이 기록 삭제').first.click(); expect(pg.locator('.log')).to_have_count(1)
            pg.get_by_role('button', name='전체 삭제').click(); dlg().get_by_role('button', name='삭제').click(); expect(pg.get_by_text('검색 기록이 없습니다.')).to_be_visible()
            # 새로고침 뒤 유지, 영상 삭제, 태그 삭제 시 영상 유지
            tab('보관함'); pg.reload(); expect(pg.locator('.card')).to_have_count(3)
            pg.locator('.card', has_text='제주').get_by_role('button', name='태그·정보 고치기').click(); dlg().get_by_role('button', name='영상 삭제').click(); pg.get_by_role('dialog', name='영상 삭제').get_by_role('button', name='삭제').click()
            expect(pg.locator('.card')).to_have_count(2)
            tab('태그'); pg.locator('main .tree .name', has_text='요리').click(); pg.locator('main .panel').get_by_role('button', name='삭제').click(); dlg().get_by_role('button', name='삭제').click()
            expect(pg.locator('main .tree .name')).to_have_text(['🏷 양식'])
            tab('보관함'); expect(pg.locator('.card')).to_have_count(2)
            # 설정: 백업 단추는 PC만, 어둡게
            pg.get_by_role('button', name='설정').click()
            expect(pg.get_by_role('button', name='백업 파일 내보내기')).to_have_count(0 if ua else 1)
            if not ua:
                with pg.expect_download() as d: pg.get_by_role('button', name='백업 파일 내보내기').click()
                path = d.value.path()
                pg.get_by_label('백업 가져오기').set_input_files(path); expect(pg.get_by_role('status')).to_contain_text('영상 0')
            pg.get_by_label('화면 테마').select_option('dark'); tab('보관함'); pg.screenshot(path=f'shots/{name}-dark.png')
            wide = pg.evaluate('document.documentElement.scrollWidth > innerWidth'); assert not wide, name + ' 가로 넘침'
            print('OK', name); ctx.close()
        b.close()
finally: srv.terminate()
print('errors:', errors)
