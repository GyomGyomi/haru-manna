import { store } from '../store.js';
import { scene } from '../ui/scene.js';
import { toast } from '../ui/dom.js';
import { coursePicker, goalPicker, estimate, nextPassage } from './parts.js';

export function start(ctx, _params, state) {
  let step = 0;
  let course = state.course ?? 'highlights';
  let goal = state.goal;

  const steps = [
    () => `<h1>하루치만큼, 매일</h1>
      <p>광야의 만나는 매일 아침 그날 먹을 만큼만 내렸습니다. 성경도 하루 한 토막씩 읽어 보세요. 하나에 약 3분이면 됩니다.</p>
      <p>읽으면 해가 뜹니다. 못 읽은 날이 있어도 밀린 숙제는 쌓이지 않습니다.</p>
      <button class="btn" data-act="next">시작하기</button>
      <label class="textlink">다른 기기의 기록 불러오기<input class="sr" type="file" accept="application/json,.json" data-change="restore"></label>`,
    () => `<h1>어디부터 읽을까요?</h1><p>언제든 바꿀 수 있고, 읽은 곳은 그대로 남습니다.</p>${coursePicker(course, ctx.index)}<button class="btn" data-act="next">다음</button>`,
    () => `<h1>하루에 얼마나 읽을까요?</h1><p>적게 잡는 편이 오래 갑니다. 하나만 읽어도 연속 기록은 이어집니다.</p>${goalPicker(goal)}
      <p class="estimate" id="estimate">${estimate(state, course, goal, ctx.index)}</p><button class="btn" data-act="finish">첫 본문 읽기</button>`,
  ];
  const html = () => `<main class="start">${scene(step * 0.25, step ? 'awake' : 'sleep')}<div class="start-body">${steps[step]()}</div></main>`;

  return {
    full: true,
    title: '시작',
    html: html(),
    act: {
      next() {
        step++;
        ctx.paint(html());
        scrollTo(0, 0);
      },
      course(el) {
        course = el.value;
      },
      goal(el) {
        goal = Number(el.value);
        document.getElementById('estimate').textContent = estimate(state, course, goal, ctx.index);
      },
      finish() {
        store.append('setup', { course, goal });
        const next = nextPassage(store.state(), ctx.index);
        ctx.go(next ? `read/${next}` : '');
      },
      async restore(el) {
        try {
          const { added } = store.mergeIn(await el.files[0].text());
          toast(`기록 ${added}개를 불러왔어요`);
          if (store.state().course) ctx.go('');
        } catch {
          toast('하루만나 백업 파일이 아니에요. "기록 내보내기"로 만든 파일을 고르세요');
        }
        el.value = '';
      },
    },
  };
}
