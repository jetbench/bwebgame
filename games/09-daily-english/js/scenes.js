/* 9번 버기 매일 영어: 일상회화 상황 은행 (직접 작성). 하루 = 상황(장면) 하나 = 주고받기 3번.
 * 장면: { c: 분류, t: 장면 이름, d: 짧은 설명, l: [[상대 영어, 상대 뜻, 내 영어, 내 뜻, 언제 쓰는지 팁] × 3] }
 * 따라 말할 문장 = 각 줄의 「내 영어」 → 장면 126개 × 3 = 378문장 (상대 대사 378개는 버기가 읽어 줌).
 * ★ 장면 ID = 's' + 배열 번호, 문장 ID = 's번호-줄'. 지난날 기록이 ID 로 남으므로 **중간에 끼우거나 지우지 말고 끝에만 붙인다.**
 * 숫자는 글자로 쓴다(인식기가 "3"·"three" 어느 쪽을 줘도 core.js 가 맞춰 줌). */
(function () {
  'use strict';
  var root = typeof window !== 'undefined' ? window : globalThis;
  var G = root.G = root.G || {};
  G.CATS = {
    greet: { name: '인사·안부', icon: '👋' }, cafe: { name: '카페', icon: '☕' }, food: { name: '식당', icon: '🍽️' },
    way: { name: '길 묻기·교통', icon: '🧭' }, shop: { name: '쇼핑', icon: '🛍️' }, phone: { name: '전화·메시지', icon: '📞' },
    plan: { name: '약속·초대', icon: '📅' }, work: { name: '회사', icon: '💼' }, school: { name: '학교·공부', icon: '🎒' },
    travel: { name: '여행·공항', icon: '✈️' }, hotel: { name: '호텔·숙소', icon: '🏨' }, health: { name: '병원·약국', icon: '🏥' },
    feel: { name: '감정·맞장구', icon: '💗' }, home: { name: '집·이웃', icon: '🏠' }
  };
  G.SCENES = [
    /* ---------- 인사·안부 ---------- */
    { c: 'greet', t: '처음 만난 사람', d: '모임에서 처음 본 사람과 인사해요.', l: [
      ["Hi, I don't think we've met. I'm Sam.", '안녕하세요, 처음 뵙는 것 같네요. 저는 샘이에요.', "Nice to meet you, Sam.", '만나서 반가워요, 샘.', "처음 만난 사람에게 가장 기본 인사. 이름을 붙이면 더 친근해요."],
      ["So, how do you know Lisa?", '그런데 리사는 어떻게 알아요?', "We work together.", '우리 같이 일해요.', "어떤 사이인지 물으면 짧게. We go to school together 도 같은 꼴."],
      ["Oh, cool. Do you live around here?", '오, 그렇구나. 이 근처 살아요?', "Yes, I live just down the street.", '네, 바로 이 길 아래 살아요.', "just down the street = 아주 가까이. 동네 이야기할 때 자주 써요."]] },
    { c: 'greet', t: '오랜만에 만난 친구', d: '길에서 오랜만에 친구를 만났어요.', l: [
      ["Hey! Long time no see!", '야! 진짜 오랜만이다!', "Wow, it's been so long!", '와, 진짜 오랜만이야!', "반가움을 크게 표현할 때. Long time no see 로 받아도 좋아요."],
      ["How have you been?", '그동안 어떻게 지냈어?', "I've been great. How about you?", '잘 지냈지. 너는?', "How have you been 에는 I've been ~ 으로 답하고 되물어요."],
      ["Pretty busy, but good.", '좀 바빴는데 잘 지냈어.', "We should grab lunch sometime.", '언제 점심 한번 먹자.', "grab lunch = 가볍게 점심 먹다. 헤어질 때 자주 하는 말."]] },
    { c: 'greet', t: '아침 인사', d: '아침에 이웃과 마주쳤어요.', l: [
      ["Good morning! Beautiful day, isn't it?", '좋은 아침이에요! 날씨 좋죠?', "Good morning! It really is.", '좋은 아침이에요! 정말 그러네요.', "isn't it? 으로 물으면 It really is 로 맞장구."],
      ["Are you heading to work?", '출근하세요?', "Yes, I'm on my way now.", '네, 지금 가는 길이에요.', "on my way = 가는 중. 어디든 이동 중일 때 써요."],
      ["Have a good one!", '좋은 하루 보내세요!', "You too. See you later!", '당신도요. 이따 봐요!', "상대가 좋은 하루를 빌어 주면 You too 로 돌려줘요."]] },
    { c: 'greet', t: '안부 묻기', d: '며칠 아팠던 동료에게 안부를 물어요.', l: [
      ["Hi! I'm back.", '안녕하세요! 저 돌아왔어요.', "Welcome back! How are you feeling?", '돌아온 걸 환영해요! 몸은 좀 어때요?', "아프거나 쉬다 온 사람에게 건네는 첫마디."],
      ["Much better, thanks.", '훨씬 나아졌어요, 고마워요.', "I'm glad to hear that.", '그 말 들으니 다행이에요.', "좋은 소식엔 I'm glad to hear that, 나쁜 소식엔 I'm sorry to hear that."],
      ["Did I miss anything?", '제가 놓친 거 있어요?', "Not much. I'll fill you in later.", '별거 없어요. 나중에 알려 줄게요.', "fill you in = 빠진 내용을 알려 주다."]] },
    { c: 'greet', t: '자기소개', d: '새 모임에서 나를 소개해요.', l: [
      ["Could you tell us a little about yourself?", '자기소개 좀 해 주시겠어요?', "Sure. I'm from Seoul, Korea.", '네. 저는 한국 서울에서 왔어요.', "출신을 말할 때 I'm from ~ 한 마디면 충분해요."],
      ["What do you like to do in your free time?", '시간 날 때 뭐 하는 걸 좋아해요?', "I like hiking and watching movies.", '등산하고 영화 보는 걸 좋아해요.', "취미는 I like ~ing 로 두세 개 이어서."],
      ["That sounds fun. Welcome to the group!", '재밌겠네요. 모임에 온 걸 환영해요!', "Thank you. I'm happy to be here.", '고마워요. 여기 오게 돼서 기뻐요.', "환영받았을 때 예의 바른 대답."]] },
    { c: 'greet', t: '헤어질 때', d: '친구 집에서 놀다가 돌아가요.', l: [
      ["Do you have to go already?", '벌써 가야 해?', "Yeah, it's getting late.", '응, 시간이 늦었어.', "자리를 뜰 때 가장 자연스러운 핑계."],
      ["Thanks for coming over.", '와 줘서 고마워.', "Thanks for having me.", '초대해 줘서 고마워.', "초대받은 쪽이 하는 인사. 집·파티·모임 모두 OK."],
      ["Text me when you get home.", '집에 도착하면 문자해.', "I will. Good night!", '그럴게. 잘 자!', "I will 만으로 약속하는 대답이 돼요."]] },
    { c: 'greet', t: '생일 축하', d: '친구 생일에 축하해 줘요.', l: [
      ["Guess what? Today's my birthday.", '있잖아, 오늘 내 생일이야.', "Happy birthday! I didn't know!", '생일 축하해! 몰랐어!', "몰랐을 때 놀람을 같이 표현하면 자연스러워요."],
      ["Thanks! I'm having a small party tonight.", '고마워! 오늘 밤 작은 파티 해.', "That sounds like fun.", '재밌겠다.', "That sounds like fun = 좋겠다, 재밌겠다. 만능 맞장구."],
      ["You should come!", '너도 와!', "I'd love to. What should I bring?", '좋지. 뭐 가져갈까?', "초대받으면 I'd love to + 가져갈 것을 물어보는 게 예의."]] },
    { c: 'greet', t: '새해 인사', d: '새해 첫날 이웃을 만났어요.', l: [
      ["Happy New Year!", '새해 복 많이 받으세요!', "Happy New Year to you, too!", '당신도 새해 복 많이 받으세요!', "새해 인사에는 to you, too 를 붙여 돌려줘요."],
      ["Did you make any resolutions?", '새해 결심 했어요?', "I want to exercise more this year.", '올해는 운동을 더 하고 싶어요.', "resolution = 새해 결심. 계획은 I want to ~ 로."],
      ["Good luck with that!", '꼭 지키길 바라요!', "Thanks. I'll do my best.", '고마워요. 최선을 다할게요.', "응원에 대한 겸손한 대답."]] },
    { c: 'greet', t: '날씨 이야기', d: '엘리베이터에서 가볍게 날씨 얘기를 해요.', l: [
      ["It's freezing today, isn't it?", '오늘 엄청 춥네요, 그렇죠?', "Yes, it's so cold.", '네, 정말 추워요.', "날씨 얘기는 낯선 사람과 가장 무난한 대화 시작."],
      ["I heard it's going to snow tonight.", '오늘 밤에 눈 온대요.', "Really? I hope the roads are okay.", '정말요? 길이 괜찮으면 좋겠네요.', "I hope ~ 로 바람을 말해요."],
      ["Stay warm!", '따뜻하게 지내요!', "You too. Take care.", '당신도요. 조심히 가요.', "Take care 는 헤어질 때 두루 쓰는 인사."]] },

    /* ---------- 카페 ---------- */
    { c: 'cafe', t: '음료 주문하기', d: '카페 카운터에서 음료를 시켜요.', l: [
      ["Hi, what can I get for you?", '안녕하세요, 뭐 드릴까요?', "Can I get an iced americano, please?", '아이스 아메리카노 한 잔 주세요.', "주문은 Can I get ~, please? 가 가장 흔해요."],
      ["Sure. What size would you like?", '네. 어떤 크기로 드릴까요?', "A large, please.", '큰 걸로 주세요.', "크기는 small, medium, large + please 로 짧게."],
      ["For here or to go?", '드시고 가세요, 가져가세요?', "To go, please.", '가져갈게요.', "매장에서 먹으면 For here, please."]] },
    { c: 'cafe', t: '맞춤 주문', d: '내 입맛에 맞게 음료를 바꿔 달라고 해요.', l: [
      ["Would you like anything in your latte?", '라테에 뭐 추가해 드릴까요?', "Could I get it with oat milk?", '귀리 우유로 해 주실 수 있어요?', "우유나 재료를 바꿀 때 with ~ 를 붙여요."],
      ["Of course. Anything else?", '물론이죠. 다른 건요?', "Less sugar, please.", '설탕 덜 넣어 주세요.', "less ~ = 덜, extra ~ = 더. 맛 조절할 때 써요."],
      ["Your drink will be ready in a minute.", '음료 곧 나와요.', "Thank you. I'll wait over there.", '고마워요. 저쪽에서 기다릴게요.', "기다릴 자리를 말하면 친절해 보여요."]] },
    { c: 'cafe', t: '자리 찾기', d: '붐비는 카페에서 앉을 곳을 찾아요.', l: [
      ["Sorry, it's pretty busy right now.", '죄송해요, 지금 좀 붐벼요.', "Is this seat taken?", '이 자리 주인 있어요?', "빈자리 같으면 먼저 이렇게 물어요."],
      ["No, go ahead.", '아니요, 앉으세요.', "Thanks. Do you mind if I sit here?", '고마워요. 여기 앉아도 괜찮을까요?', "Do you mind if ~ 는 정중한 허락 구하기."],
      ["Not at all.", '전혀요.', "Thanks. I'll be quiet.", '고마워요. 조용히 있을게요.', "Do you mind 에 Not at all 은 괜찮다는 뜻이에요."]] },
    { c: 'cafe', t: '와이파이 묻기', d: '카페에서 인터넷을 쓰고 싶어요.', l: [
      ["Is there anything else I can help you with?", '더 도와드릴 게 있나요?', "Do you have wi-fi here?", '여기 와이파이 있어요?', "시설을 물을 때 Do you have ~ here?"],
      ["Yes, the password is on your receipt.", '네, 비밀번호는 영수증에 있어요.', "Great. Where can I charge my phone?", '좋아요. 휴대폰은 어디서 충전할 수 있어요?', "Where can I ~? 로 장소를 물어요."],
      ["There are outlets by the window.", '창가에 콘센트가 있어요.', "Perfect. Thanks a lot.", '딱 좋네요. 정말 고마워요.', "Perfect 는 딱 좋다는 가벼운 만족 표현."]] },
    { c: 'cafe', t: '주문이 잘못 나왔어요', d: '시킨 것과 다른 음료가 나왔어요.', l: [
      ["Here's your hot chocolate.", '핫초코 나왔습니다.', "Sorry, I think this isn't mine.", '죄송한데 이거 제 것이 아닌 것 같아요.', "I think 를 붙이면 부드럽게 들려요."],
      ["Oh, what did you order?", '아, 뭐 주문하셨어요?', "I ordered a green tea latte.", '녹차 라테 시켰어요.', "order 의 과거 ordered. 주문 내역 말할 때."],
      ["I'm so sorry. I'll make it right away.", '정말 죄송해요. 바로 만들어 드릴게요.', "No problem. Take your time.", '괜찮아요. 천천히 하세요.', "상대가 사과하면 No problem 으로 편하게 해 줘요."]] },
    { c: 'cafe', t: '빵이랑 같이', d: '음료와 함께 먹을 빵을 골라요.', l: [
      ["Would you like something to eat with that?", '같이 드실 것도 필요하세요?', "What do you recommend?", '뭐가 맛있어요?', "추천받을 때 가장 쉬운 한마디."],
      ["Our blueberry muffins are very popular.", '블루베리 머핀이 인기 많아요.', "I'll have one of those, please.", '그거 하나 주세요.', "I'll have ~ = 그걸로 할게요. 주문 확정할 때."],
      ["Would you like it warmed up?", '데워 드릴까요?', "Yes, please. That would be great.", '네, 그래 주시면 좋겠어요.', "제안을 받으면 Yes, please 로 정중하게."]] },
    { c: 'cafe', t: '계산하기', d: '카페에서 돈을 내요.', l: [
      ["That'll be six dollars.", '육 달러입니다.', "Can I pay by card?", '카드로 낼 수 있어요?', "결제 수단 묻기. 현금은 in cash."],
      ["Sure. Tap your card here.", '네. 여기에 카드 대 주세요.', "Could I get a receipt, please?", '영수증 주실 수 있어요?', "영수증 달라고 할 때."],
      ["Here you go. Have a nice day!", '여기요. 좋은 하루 보내세요!', "Thanks, you too!", '고마워요, 당신도요!', "계산 끝 인사. 짧게 you too."]] },
    { c: 'cafe', t: '친구랑 카페 수다', d: '친구와 카페에서 메뉴를 고르며 이야기해요.', l: [
      ["What are you getting?", '너 뭐 마실 거야?', "I think I'll get a smoothie.", '난 스무디 마실까 봐.', "I think I'll ~ = ~할까 봐. 고민하며 정할 때."],
      ["Good idea. It's too hot for coffee.", '좋은 생각이다. 커피 마시기엔 너무 덥다.', "Let's sit outside on the terrace.", '밖에 테라스에 앉자.', "Let's ~ 는 같이 하자는 제안."],
      ["Sure. I'll grab some napkins.", '좋아. 내가 냅킨 챙길게.', "Thanks. I'll find us a table.", '고마워. 내가 자리 찾을게.', "역할을 나눌 때 I'll ~ 로."]] },
    { c: 'cafe', t: '리필 부탁', d: '음료를 다 마셔서 더 달라고 해요.', l: [
      ["How is everything?", '괜찮으세요?', "It's great, thanks.", '아주 좋아요, 고마워요.', "직원이 괜찮냐고 물을 때 기본 대답."],
      ["Can I get you anything else?", '더 필요한 거 있으세요?', "Could I get a refill, please?", '리필 좀 해 주실 수 있어요?', "refill = 음료 다시 채우기."],
      ["Sure. Same thing?", '네. 같은 걸로요?', "Yes, the same, please.", '네, 같은 걸로 주세요.', "같은 걸 또 달라고 할 때 the same."]] },

    /* ---------- 식당 ---------- */
    { c: 'food', t: '자리 안내 받기', d: '식당에 들어가서 자리를 부탁해요.', l: [
      ["Hi, how many people?", '안녕하세요, 몇 분이세요?', "A table for two, please.", '두 명 자리 부탁해요.', "인원수는 A table for ~ 로 말해요."],
      ["Do you have a reservation?", '예약하셨어요?', "No, we don't.", '아니요, 안 했어요.', "예약했으면 Yes, under Kim 처럼 이름을 말해요."],
      ["It'll be about a ten-minute wait.", '십 분 정도 기다리셔야 해요.', "That's fine. We'll wait.", '괜찮아요. 기다릴게요.', "기다려도 될 때. 못 기다리면 Maybe next time."]] },
    { c: 'food', t: '음식 주문하기', d: '메뉴를 보고 음식을 시켜요.', l: [
      ["Are you ready to order?", '주문하시겠어요?', "Yes, I'll have the pasta, please.", '네, 파스타로 주세요.', "I'll have the ~ 는 음식 주문의 기본."],
      ["Would you like a salad with that?", '샐러드도 같이 드릴까요?', "No, thanks. Just the pasta.", '아니요, 괜찮아요. 파스타만요.', "거절은 No, thanks 로 부드럽게."],
      ["And to drink?", '마실 건요?', "Just water, please.", '그냥 물 주세요.', "Just ~ 는 그냥 ~만."]] },
    { c: 'food', t: '알레르기 말하기', d: '못 먹는 재료가 있어요.', l: [
      ["Do you have any food allergies?", '음식 알레르기 있으세요?', "Yes, I'm allergic to peanuts.", '네, 땅콩 알레르기가 있어요.', "I'm allergic to ~ 는 꼭 외워 둘 안전 표현."],
      ["Okay. The curry has peanuts in it.", '알겠어요. 카레에 땅콩이 들어가요.', "Then I'll have something else.", '그럼 다른 걸로 할게요.', "바꿀 때 something else."],
      ["The chicken is safe for you.", '치킨은 괜찮아요.', "Great, I'll take the chicken.", '좋아요, 치킨으로 할게요.', "I'll take ~ 도 그걸로 하겠다는 말."]] },
    { c: 'food', t: '맛 칭찬하기', d: '음식이 정말 맛있어요.', l: [
      ["How is your food?", '음식 어떠세요?', "It's delicious!", '정말 맛있어요!', "맛있다는 가장 흔한 말. 더 강하게 It's amazing!"],
      ["I'm glad you like it.", '마음에 드신다니 기뻐요.', "What's in the sauce?", '소스에 뭐가 들어가요?', "재료가 궁금할 때 What's in ~?"],
      ["It's our secret recipe.", '저희 비밀 요리법이에요.', "I'll definitely come back.", '꼭 다시 올게요.', "definitely = 꼭, 분명히. 칭찬 마무리로 좋아요."]] },
    { c: 'food', t: '계산서 부탁', d: '식사를 마치고 계산해요.', l: [
      ["Can I get you any dessert?", '디저트 드릴까요?', "No, thanks. Could we get the check?", '괜찮아요. 계산서 주시겠어요?', "미국은 check, 영국은 bill 이라고 해요."],
      ["Sure. Together or separate?", '네. 같이 하세요, 따로 하세요?', "Separate, please.", '따로 해 주세요.', "나눠 낼 때 separate, 한 번에 낼 때 together."],
      ["Here you are.", '여기 있습니다.', "Thank you. Everything was great.", '고마워요. 다 좋았어요.', "식당을 나설 때 남기는 칭찬 한마디."]] },
    { c: 'food', t: '배달 시키기', d: '전화로 음식을 배달시켜요.', l: [
      ["Pizza Town, how can I help you?", '피자 타운입니다, 무엇을 도와드릴까요?', "Hi, I'd like to order a delivery.", '안녕하세요, 배달 주문하고 싶어요.', "I'd like to ~ 는 정중하게 원하는 것을 말하는 꼴."],
      ["What would you like?", '뭘로 드릴까요?', "One large pepperoni pizza, please.", '페퍼로니 피자 큰 거 하나요.', "개수 + 크기 + 메뉴 순서로 말해요."],
      ["It'll take about thirty minutes.", '삼십 분쯤 걸려요.', "Okay. Thank you so much.", '알겠어요. 정말 고마워요.', "시간을 들으면 Okay 로 확인."]] },
    { c: 'food', t: '포장하기', d: '남은 음식을 싸 가고 싶어요.', l: [
      ["Are you still working on that?", '아직 드시는 중이세요?', "I'm done, but could I get a box?", '다 먹었는데, 포장 용기 좀 주실래요?', "still working on that = 아직 먹고 있냐는 뜻."],
      ["Of course. I'll bring one.", '물론이죠. 가져다 드릴게요.', "Thanks. It was too much for me.", '고마워요. 저한테는 너무 많았어요.', "양이 많았을 때 It was too much."],
      ["It happens all the time.", '자주 그래요.', "The portions here are huge.", '여기는 양이 엄청 많네요.', "portion = 1인분 양."]] },
    { c: 'food', t: '친구랑 메뉴 고르기', d: '친구와 저녁 메뉴를 정해요.', l: [
      ["What do you feel like eating?", '뭐 먹고 싶어?', "I'm in the mood for Korean food.", '한식이 당기네.', "in the mood for ~ = ~가 당기다."],
      ["Me too. How about bibimbap?", '나도. 비빔밥 어때?', "Sounds perfect. I know a good place.", '완전 좋아. 좋은 데 알아.', "좋은 가게를 안다고 할 때 I know a good place."],
      ["Is it far from here?", '여기서 멀어?', "No, it's a five-minute walk.", '아니, 걸어서 오 분이야.', "a five-minute walk = 걸어서 오 분."]] },
    { c: 'food', t: '음식이 안 나왔어요', d: '주문한 지 한참 지났어요.', l: [
      ["Is everything okay here?", '괜찮으세요?', "We ordered a while ago.", '주문한 지 좀 됐어요.', "a while ago = 좀 전에. 기다렸다는 걸 부드럽게."],
      ["I'm sorry. Let me check on that.", '죄송해요. 확인해 볼게요.', "Thank you. We're in a bit of a hurry.", '고마워요. 저희가 좀 바빠서요.', "in a hurry = 급하다. a bit of 로 부드럽게."],
      ["Your food is coming right out.", '음식 바로 나와요.', "Great, thanks for checking.", '좋아요, 확인해 줘서 고마워요.', "Thanks for ~ing 로 고마운 일을 콕 집어요."]] },

    /* ---------- 길 묻기·교통 ---------- */
    { c: 'way', t: '역 가는 길', d: '지하철역을 찾고 있어요.', l: [
      ["You look lost. Can I help you?", '길 잃으신 것 같네요. 도와드릴까요?', "Yes, please. Where's the subway station?", '네, 부탁해요. 지하철역이 어디예요?', "Where's ~? 로 장소를 바로 물어요."],
      ["Go straight and turn left at the corner.", '쭉 가다가 모퉁이에서 왼쪽으로 가세요.', "Is it far from here?", '여기서 멀어요?', "거리가 궁금할 때 이 한마디."],
      ["No, it's about five minutes on foot.", '아니요, 걸어서 오 분쯤이에요.', "Thank you so much for your help.", '도와줘서 정말 고마워요.', "길을 알려 준 사람에게 하는 인사."]] },
    { c: 'way', t: '버스 타기', d: '정류장에서 버스를 확인해요.', l: [
      ["Where are you headed?", '어디 가세요?', "Does this bus go to City Hall?", '이 버스 시청에 가요?', "Does this bus go to ~? 버스 탈 때 필수."],
      ["Yes, it does.", '네, 가요.', "How many stops is it?", '몇 정거장이에요?', "stop = 정거장."],
      ["It's about six stops.", '여섯 정거장쯤이에요.', "Could you tell me when we get there?", '도착하면 알려 주실래요?', "내릴 곳이 걱정될 때 부탁하는 말."]] },
    { c: 'way', t: '택시 타기', d: '택시 기사님과 이야기해요.', l: [
      ["Where to?", '어디로 갈까요?', "To the airport, please.", '공항으로 가 주세요.', "택시는 To ~, please 한마디면 돼요."],
      ["Which terminal?", '몇 터미널이요?', "Terminal two, please.", '제이 터미널이요.', "숫자는 또박또박. two 는 투."],
      ["We'll be there in forty minutes.", '사십 분 후에 도착해요.', "Great. Could you turn up the heat?", '좋아요. 히터 좀 세게 해 주실래요?', "turn up = 세게 하다, turn down = 약하게 하다."]] },
    { c: 'way', t: '지하철 갈아타기', d: '지하철에서 환승을 물어봐요.', l: [
      ["Excuse me, you dropped your card.", '저기요, 카드 떨어뜨리셨어요.', "Oh, thank you! Can I ask you something?", '아, 고마워요! 뭐 좀 물어봐도 돼요?', "질문을 시작하기 전에 정중하게."],
      ["Sure, what is it?", '그럼요, 뭔데요?', "Where do I transfer to the green line?", '초록색 노선은 어디서 갈아타요?', "transfer = 갈아타다."],
      ["Get off at the next stop.", '다음 역에서 내리세요.', "Got it. Thanks a lot!", '알겠어요. 정말 고마워요!', "Got it = 알겠어요. 짧고 편한 대답."]] },
    { c: 'way', t: '가까운 편의점', d: '근처 편의점을 찾아요.', l: [
      ["Hi there. Need some help?", '안녕하세요. 도움 필요하세요?', "Is there a convenience store near here?", '이 근처에 편의점 있어요?', "Is there a ~ near here? 는 어디서나 써요."],
      ["There's one across the street.", '길 건너에 하나 있어요.', "Next to the bank?", '은행 옆이요?', "next to = 옆에. 위치 확인할 때."],
      ["That's right. You can't miss it.", '맞아요. 금방 찾으실 거예요.', "Perfect. Thanks!", '좋아요. 고마워요!', "You can't miss it = 쉽게 찾는다는 뜻이에요."]] },
    { c: 'way', t: '길을 잃었어요', d: '낯선 동네에서 길을 잃었어요.', l: [
      ["Are you okay?", '괜찮으세요?', "I think I'm lost.", '저 길을 잃은 것 같아요.', "길 잃었을 때 먼저 하는 말."],
      ["Where are you trying to go?", '어디 가시려고요?', "I'm looking for this hotel.", '이 호텔을 찾고 있어요.', "지도를 보여 주며 this ~ 라고 하면 돼요."],
      ["Let me show you on the map.", '지도에서 보여 드릴게요.', "That's very kind of you.", '정말 친절하시네요.', "친절에 감동했을 때 쓰는 고마움."]] },
    { c: 'way', t: '기차표 사기', d: '역 창구에서 표를 사요.', l: [
      ["Next, please. Where would you like to go?", '다음 분이요. 어디 가세요?', "One ticket to Busan, please.", '부산 가는 표 한 장 주세요.', "One ticket to ~ 로 목적지를 말해요."],
      ["One way or round trip?", '편도요, 왕복이요?', "Round trip, please.", '왕복으로 주세요.', "one way = 편도, round trip = 왕복."],
      ["The next train leaves at three.", '다음 기차는 세 시에 출발해요.', "Which platform is it?", '몇 번 승강장이에요?', "platform = 승강장."]] },
    { c: 'way', t: '자전거 빌리기', d: '공원에서 자전거를 빌려요.', l: [
      ["Welcome! Would you like to rent a bike?", '어서 오세요! 자전거 빌리시게요?', "Yes. How much is it per hour?", '네. 한 시간에 얼마예요?', "per hour = 한 시간에. 요금 물을 때."],
      ["It's five dollars an hour.", '한 시간에 오 달러예요.', "I'll take it for two hours.", '두 시간 빌릴게요.', "I'll take it for ~ 로 기간을 정해요."],
      ["Here's your helmet.", '헬멧 여기 있어요.', "Thanks. Where do I return it?", '고마워요. 어디로 반납해요?', "return = 돌려주다, 반납하다."]] },
    { c: 'way', t: '주차장 찾기', d: '차를 세울 곳을 물어봐요.', l: [
      ["Can I help you?", '도와드릴까요?', "Is there a parking lot nearby?", '근처에 주차장 있어요?', "parking lot = 주차장. nearby = 근처에."],
      ["There's one behind the building.", '건물 뒤에 하나 있어요.', "Is it free?", '무료예요?', "공짜인지 물을 때 Is it free?"],
      ["It's free for the first hour.", '첫 한 시간은 무료예요.', "Good to know. Thank you!", '알아 두면 좋겠네요. 고마워요!', "Good to know = 좋은 정보 고마워요."]] },

    /* ---------- 쇼핑 ---------- */
    { c: 'shop', t: '옷 입어 보기', d: '옷 가게에서 옷을 입어 봐요.', l: [
      ["Hi, are you looking for anything?", '안녕하세요, 찾으시는 거 있어요?', "I'm just looking, thanks.", '그냥 둘러보는 중이에요, 고마워요.', "점원이 다가오면 편하게 쓰는 말."],
      ["Let me know if you need help.", '도움 필요하면 말씀하세요.', "Actually, can I try this on?", '사실, 이거 입어 봐도 돼요?', "try on = 입어 보다."],
      ["Sure. The fitting room is over there.", '네. 탈의실은 저쪽이에요.', "Thanks. I'll be right back.", '고마워요. 금방 올게요.', "I'll be right back = 금방 올게요."]] },
    { c: 'shop', t: '사이즈 바꾸기', d: '옷이 작아서 다른 사이즈를 찾아요.', l: [
      ["How does it fit?", '잘 맞으세요?', "It's a little too small.", '조금 작아요.', "a little too ~ = 조금 너무 ~하다."],
      ["Would you like a bigger size?", '더 큰 사이즈 드릴까요?', "Yes, do you have a medium?", '네, 미디엄 있어요?', "사이즈를 콕 집어 물어요."],
      ["Let me check in the back.", '창고에서 확인해 볼게요.', "Thank you. No rush.", '고마워요. 천천히 하세요.', "No rush = 서두르지 않아도 돼요."]] },
    { c: 'shop', t: '가격 묻기', d: '마음에 드는 물건의 값을 물어요.', l: [
      ["That's one of our best sellers.", '그게 제일 잘 팔리는 거예요.', "How much is this?", '이거 얼마예요?', "가장 기본적인 가격 질문."],
      ["It's thirty dollars.", '삼십 달러예요.', "Is it on sale?", '세일 중이에요?', "on sale = 할인 중."],
      ["Yes, it's twenty percent off today.", '네, 오늘 이십 퍼센트 할인이에요.', "Great! I'll take it.", '좋아요! 이걸로 살게요.', "사기로 정했을 때 I'll take it."]] },
    { c: 'shop', t: '환불하기', d: '산 물건을 돌려주고 싶어요.', l: [
      ["Hi, how can I help you?", '안녕하세요, 무엇을 도와드릴까요?', "I'd like to return this.", '이거 반품하고 싶어요.', "return = 반품. 정중하게 I'd like to."],
      ["Is there a problem with it?", '무슨 문제 있으세요?', "It doesn't work.", '작동이 안 돼요.', "고장 났을 때 가장 간단한 말."],
      ["Do you have the receipt?", '영수증 있으세요?', "Yes, here it is.", '네, 여기 있어요.', "건네줄 때 Here it is."]] },
    { c: 'shop', t: '선물 고르기', d: '친구 선물을 고르는 중이에요.', l: [
      ["Are you shopping for yourself?", '본인 거 사시는 거예요?', "No, it's a gift for my friend.", '아니요, 친구 선물이에요.', "gift = 선물. present 도 같은 뜻."],
      ["How about this scarf?", '이 스카프 어때요?', "She would love that.", '친구가 정말 좋아하겠어요.', "would love = 정말 좋아할 것이다."],
      ["Would you like it gift-wrapped?", '선물 포장해 드릴까요?', "Yes, please. That would be lovely.", '네, 그러면 정말 좋겠어요.', "lovely = 멋진, 좋은. 부드러운 칭찬."]] },
    { c: 'shop', t: '마트에서', d: '마트에서 물건 위치를 물어요.', l: [
      ["Can I help you find something?", '찾는 거 도와드릴까요?', "Where can I find the milk?", '우유는 어디 있어요?', "Where can I find ~? 마트·서점 어디서나."],
      ["It's in aisle five.", '오 번 통로에 있어요.', "Thanks. Do you have plastic bags?", '고마워요. 비닐봉지 있어요?', "aisle = 마트 통로."],
      ["They're ten cents each.", '하나에 십 센트예요.', "I'll take two, please.", '두 개 주세요.', "필요한 개수 + please."]] },
    { c: 'shop', t: '색깔 고르기', d: '다른 색을 찾아요.', l: [
      ["This bag comes in three colors.", '이 가방은 세 가지 색이 있어요.', "Do you have it in black?", '검은색 있어요?', "Do you have it in ~? 로 색·사이즈를 물어요."],
      ["Yes, here you go.", '네, 여기요.', "I like this one better.", '이게 더 좋네요.', "비교해서 고를 때 better."],
      ["It looks great on you.", '정말 잘 어울려요.', "Thank you. I'll get this one.", '고마워요. 이걸로 할게요.', "look great on you = 잘 어울린다."]] },
    { c: 'shop', t: '계산대에서', d: '계산대에서 결제해요.', l: [
      ["Did you find everything okay?", '다 잘 찾으셨어요?', "Yes, thank you.", '네, 고마워요.', "계산대 직원이 자주 하는 질문."],
      ["Would you like a bag?", '봉투 필요하세요?', "No, thanks. I have my own.", '괜찮아요. 가져왔어요.', "my own = 내 것. 장바구니 가져왔을 때."],
      ["Your total is fifteen dollars.", '총 십오 달러입니다.', "Can I use this coupon?", '이 쿠폰 쓸 수 있어요?', "쿠폰·포인트 쓸 때 Can I use ~?"]] },
    { c: 'shop', t: '온라인 주문 문의', d: '주문한 택배가 안 와서 물어요.', l: [
      ["Customer service, how may I help you?", '고객 센터입니다, 무엇을 도와드릴까요?', "My package hasn't arrived yet.", '택배가 아직 안 왔어요.', "hasn't arrived yet = 아직 안 왔다."],
      ["Can I have your order number?", '주문 번호 알려 주시겠어요?', "Sure, let me find it.", '네, 찾아볼게요.', "시간을 벌 때 let me find it."],
      ["It will arrive tomorrow.", '내일 도착할 거예요.', "Okay, thanks for checking.", '알겠어요, 확인해 줘서 고마워요.', "확인해 준 것에 대한 인사."]] },

    /* ---------- 전화·메시지 ---------- */
    { c: 'phone', t: '전화 받기', d: '모르는 번호로 전화가 왔어요.', l: [
      ["Hello, is this Jimin?", '여보세요, 지민 씨인가요?', "Yes, speaking. Who's calling?", '네, 전데요. 누구세요?', "Speaking = 제가 그 사람이에요. 전화 전용 표현."],
      ["This is Tom from the bank.", '은행의 톰입니다.', "Oh, hi. What can I do for you?", '아, 안녕하세요. 무슨 일이세요?', "용건을 물을 때 정중한 꼴."],
      ["Is now a good time to talk?", '지금 통화 괜찮으세요?', "Sorry, can I call you back later?", '죄송한데 나중에 다시 걸어도 될까요?', "call back = 다시 전화하다."]] },
    { c: 'phone', t: '잘 안 들려요', d: '통화 소리가 끊겨요.', l: [
      ["Hello? Can you hear me?", '여보세요? 들려요?', "Sorry, you're breaking up.", '미안해요, 소리가 끊겨요.', "breaking up = 전화 소리가 끊기다."],
      ["Is this better?", '이제 좀 나아요?', "Could you speak a little louder?", '조금만 더 크게 말해 줄래요?', "louder = 더 크게."],
      ["How about now?", '지금은요?', "Much better. I can hear you now.", '훨씬 나아요. 이제 들려요.', "잘 들리면 Much better 로 알려 줘요."]] },
    { c: 'phone', t: '메시지 남기기', d: '찾는 사람이 자리에 없어요.', l: [
      ["Sorry, she's not here right now.", '죄송해요, 지금 자리에 안 계세요.', "Can I leave a message?", '메시지 남겨도 될까요?', "leave a message = 메시지를 남기다."],
      ["Of course. Go ahead.", '물론이죠. 말씀하세요.', "Please tell her to call me back.", '다시 전화해 달라고 전해 주세요.', "tell her to ~ = 그녀에게 ~하라고 전하다."],
      ["Does she have your number?", '번호 알고 계세요?', "I think so, but I'll give it to you.", '그럴 거예요, 그래도 알려 드릴게요.', "I think so = 그럴 거예요."]] },
    { c: 'phone', t: '잘못 건 전화', d: '번호를 잘못 눌렀어요.', l: [
      ["Hello, Green Dental Clinic.", '여보세요, 그린 치과입니다.', "Oh, sorry. I think I have the wrong number.", '아, 죄송해요. 번호를 잘못 건 것 같아요.', "wrong number = 잘못 건 전화."],
      ["Who are you trying to reach?", '누구랑 통화하시려고요?', "I was calling my friend.", '친구한테 전화하려고 했어요.', "was calling = 걸려고 했다."],
      ["No problem. It happens.", '괜찮아요. 그럴 수 있죠.', "Sorry to bother you. Bye!", '귀찮게 해서 죄송해요. 안녕히 계세요!', "Sorry to bother you = 방해해서 미안해요."]] },
    { c: 'phone', t: '영상 통화', d: '가족과 영상 통화를 해요.', l: [
      ["Can you see me okay?", '나 잘 보여?', "Your screen is frozen.", '화면이 멈췄어.', "frozen = 얼어붙은, 멈춘."],
      ["Let me move closer to the router.", '공유기 가까이 가 볼게.', "Okay, now I can see you.", '응, 이제 보여.', "now I can ~ = 이제 ~할 수 있어."],
      ["I miss you so much.", '정말 보고 싶다.', "I miss you too. Call me again soon.", '나도 보고 싶어. 곧 또 전화해.', "I miss you too 는 가족·친구에게 자주."]] },
    { c: 'phone', t: '문자 답장', d: '친구 문자에 늦게 답해요.', l: [
      ["Why didn't you text me back?", '왜 문자 답장 안 했어?', "Sorry, I was so busy today.", '미안, 오늘 너무 바빴어.', "답장이 늦었을 때 사과."],
      ["It's okay. Are we still on for tonight?", '괜찮아. 오늘 밤 약속 그대로지?', "Of course. See you at seven.", '물론이지. 일곱 시에 봐.', "Are we still on? = 약속 유효하지?"],
      ["Great. Don't be late!", '좋아. 늦지 마!', "I won't. I promise.", '안 늦을게. 약속해.', "I won't = 안 그럴게."]] },
    { c: 'phone', t: '배터리가 없어요', d: '통화 중 배터리가 떨어져 가요.', l: [
      ["So what time should we meet?", '그럼 몇 시에 만날까?', "Sorry, my battery is almost dead.", '미안, 배터리가 거의 다 됐어.', "battery is dead = 배터리가 다 됐다."],
      ["Oh no. Let's talk quickly.", '이런. 빨리 말하자.', "Let's meet at the station at six.", '역에서 여섯 시에 만나자.', "장소 + 시간 순서로 짧게."],
      ["Got it. Charge your phone!", '알겠어. 폰 충전해!', "I will. Bye!", '그럴게. 안녕!', "끊을 때 짧게 Bye."]] },
    { c: 'phone', t: '예약 전화', d: '미용실에 전화로 예약해요.', l: [
      ["Hi, Style Hair Salon.", '안녕하세요, 스타일 헤어 살롱입니다.', "Hi, I'd like to make an appointment.", '안녕하세요, 예약하고 싶어요.', "병원·미용실 예약은 appointment."],
      ["When would you like to come in?", '언제 오고 싶으세요?', "Is Saturday morning available?", '토요일 오전 가능해요?', "available = 가능한, 비어 있는."],
      ["We have an opening at ten.", '열 시에 자리가 있어요.', "Ten is perfect. Thank you.", '열 시 딱 좋아요. 고마워요.', "시간을 확정할 때 ~ is perfect."]] },
    { c: 'phone', t: '부탁 전화', d: '집에 오는 가족에게 심부름을 부탁해요.', l: [
      ["Hey, what's up?", '응, 무슨 일이야?', "Can you do me a favor?", '부탁 하나 들어줄래?', "do me a favor = 부탁을 들어주다."],
      ["Sure, what is it?", '그럼, 뭔데?', "Could you pick up some milk on your way home?", '집에 오는 길에 우유 좀 사 올래?', "pick up = 사 오다, 가져오다."],
      ["No problem. Anything else?", '알았어. 또 필요한 거 있어?', "That's it. Thanks a lot!", '그게 다야. 정말 고마워!', "That's it = 그게 다야."]] },

    /* ---------- 약속·초대 ---------- */
    { c: 'plan', t: '주말 약속 잡기', d: '친구와 주말에 만날 약속을 해요.', l: [
      ["Are you free this weekend?", '이번 주말에 시간 돼?', "I'm free on Saturday.", '토요일에 시간 돼.', "요일 앞에는 on 을 써요."],
      ["Do you want to see a movie?", '영화 볼래?', "Sounds good. What time?", '좋아. 몇 시에?', "Sounds good = 좋아. 제안에 가장 흔한 대답."],
      ["How about two o'clock?", '두 시 어때?', "Two works for me.", '두 시 좋아.', "~ works for me = 나는 그 시간 괜찮아."]] },
    { c: 'plan', t: '약속 미루기', d: '일이 생겨서 약속을 바꿔야 해요.', l: [
      ["We're still meeting tomorrow, right?", '우리 내일 만나는 거 맞지?', "Actually, something came up.", '사실, 일이 좀 생겼어.', "something came up = 갑자기 일이 생겼다."],
      ["Oh no. Is everything okay?", '이런. 괜찮은 거야?', "Yes, but can we meet next week instead?", '응, 근데 대신 다음 주에 만날 수 있을까?', "instead = 대신에."],
      ["Sure, no problem.", '그럼, 괜찮아.', "Thanks for understanding.", '이해해 줘서 고마워.', "약속을 바꿀 때 꼭 붙이는 고마움."]] },
    { c: 'plan', t: '집들이 초대', d: '친구를 집으로 초대해요.', l: [
      ["I heard you moved!", '이사했다며!', "Yes! Come to my housewarming party.", '응! 우리 집들이에 와.', "housewarming party = 집들이."],
      ["I'd love to. When is it?", '좋지. 언제야?', "It's this Friday evening.", '이번 금요일 저녁이야.', "날짜는 It's ~ 로 알려 줘요."],
      ["Should I bring anything?", '뭐 가져갈까?', "Just bring yourself!", '그냥 몸만 와!', "빈손으로 와도 된다는 친근한 표현."]] },
    { c: 'plan', t: '초대 거절하기', d: '가고 싶지만 갈 수 없어요.', l: [
      ["Do you want to come to the beach with us?", '우리랑 바다 갈래?', "I'd love to, but I can't.", '정말 가고 싶은데, 못 가.', "거절할 때 I'd love to, but ~ 로 부드럽게."],
      ["Why not?", '왜?', "I have to work this weekend.", '이번 주말에 일해야 해.', "have to = 해야 한다."],
      ["That's too bad.", '아쉽다.', "Maybe next time. Have fun!", '다음에 가자. 재밌게 놀아!', "Maybe next time 은 다음을 기약하는 말."]] },
    { c: 'plan', t: '만날 장소 정하기', d: '어디서 만날지 정해요.', l: [
      ["Where should we meet?", '어디서 만날까?', "How about in front of the library?", '도서관 앞 어때?', "How about ~? = ~ 어때?"],
      ["Which entrance?", '어느 입구?', "The main entrance.", '정문.', "main entrance = 정문."],
      ["Okay. Call me if you're running late.", '알겠어. 늦으면 전화해.', "Will do. See you there!", '그럴게. 거기서 봐!', "Will do = 그럴게. 짧고 편한 대답."]] },
    { c: 'plan', t: '늦을 것 같아요', d: '약속에 늦을 것 같아서 연락해요.', l: [
      ["Where are you? I'm already here.", '어디야? 난 벌써 왔어.', "Sorry, I'm running late.", '미안, 좀 늦어.', "running late = 늦어지고 있다."],
      ["How long will you be?", '얼마나 걸려?', "I'll be there in ten minutes.", '십 분 안에 갈게.', "in + 시간 = ~ 후에."],
      ["Okay, I'll wait at the cafe.", '알겠어, 카페에서 기다릴게.', "Thanks. I'll buy you a coffee.", '고마워. 커피 살게.', "미안함을 갚을 때 I'll buy you ~."]] },
    { c: 'plan', t: '저녁 먹자', d: '퇴근 후 저녁을 같이 먹자고 해요.', l: [
      ["What are you doing after work?", '퇴근하고 뭐 해?', "Nothing much. Why?", '별거 없어. 왜?', "Nothing much = 딱히 없어."],
      ["Do you want to grab dinner?", '저녁 같이 먹을래?', "Sure. What are you in the mood for?", '좋아. 뭐 먹고 싶어?', "in the mood for = ~이 당기는."],
      ["Anything is fine with me.", '난 아무거나 좋아.', "Then let's try the new Thai place.", '그럼 새로 생긴 태국 음식점 가 보자.', "try = 처음 가 보다, 먹어 보다."]] },
    { c: 'plan', t: '파티에 도착', d: '초대받은 파티에 도착했어요.', l: [
      ["Hey, you made it!", '왔구나!', "Thanks for inviting me.", '초대해 줘서 고마워.', "you made it = 왔구나, 해냈구나."],
      ["Come in. Can I get you a drink?", '들어와. 마실 것 줄까?', "Just some juice, please.", '주스 좀 줘.', "some 을 붙이면 부드러워요."],
      ["Make yourself at home.", '편하게 있어.', "Thanks. Your place is so nice.", '고마워. 집 진짜 좋다.', "your place = 너희 집. 집 칭찬 한마디."]] },
    { c: 'plan', t: '여행 계획', d: '친구와 여행 계획을 세워요.', l: [
      ["Where should we go for vacation?", '휴가 때 어디 갈까?', "How about Jeju Island?", '제주도 어때?', "장소 제안도 How about ~?"],
      ["Great idea! When should we go?", '좋은 생각! 언제 갈까?', "Let's go in early June.", '유월 초에 가자.', "early June = 유월 초."],
      ["I'll look for flights.", '내가 비행기 알아볼게.', "And I'll book the hotel.", '그럼 난 호텔 예약할게.', "book = 예약하다."]] },

    /* ---------- 회사 ---------- */
    { c: 'work', t: '첫 출근', d: '새 회사에 첫 출근했어요.', l: [
      ["You must be the new designer.", '새로 오신 디자이너시군요.', "Yes, I'm Kim. Nice to meet you.", '네, 김이에요. 만나서 반가워요.', "첫인사는 이름 + Nice to meet you."],
      ["Welcome to the team!", '팀에 온 걸 환영해요!', "Thank you. I'm excited to be here.", '고마워요. 여기 와서 설레요.', "excited = 설레는, 신나는."],
      ["Let me show you around.", '여기저기 안내해 드릴게요.', "That would be great.", '그래 주시면 좋겠어요.', "show around = 구경시켜 주다."]] },
    { c: 'work', t: '도움 요청', d: '동료에게 도움을 부탁해요.', l: [
      ["You look busy.", '바빠 보이네요.', "Could you help me with this report?", '이 보고서 좀 도와주실래요?', "help me with ~ = ~를 도와주다."],
      ["Sure. What's the problem?", '그럼요. 뭐가 문제예요?', "I'm not sure how to make this chart.", '이 차트를 어떻게 만드는지 모르겠어요.', "how to ~ = ~하는 방법."],
      ["It's easy. I'll show you.", '쉬워요. 보여 줄게요.', "Thanks. I owe you one.", '고마워요. 신세 졌네요.', "I owe you one = 하나 빚졌어요."]] },
    { c: 'work', t: '회의 시작', d: '회의를 시작해요.', l: [
      ["Is everyone here?", '다 오셨나요?', "I think so. Let's get started.", '그런 것 같아요. 시작하죠.', "Let's get started = 시작합시다."],
      ["What's first on the agenda?", '첫 안건이 뭐죠?', "Let's talk about the new project.", '새 프로젝트 얘기부터 하죠.', "agenda = 회의 안건."],
      ["Do you have the numbers?", '숫자 자료 있어요?', "Yes, I'll share my screen.", '네, 화면 공유할게요.', "share my screen = 화면 공유."]] },
    { c: 'work', t: '의견 말하기', d: '회의에서 내 생각을 말해요.', l: [
      ["What do you think about this plan?", '이 계획 어떻게 생각해요?', "I think it's a good start.", '좋은 출발인 것 같아요.', "I think ~ 로 의견을 부드럽게."],
      ["Any concerns?", '걱정되는 점은요?', "The deadline seems a little tight.", '마감이 좀 빠듯해 보여요.', "tight = 빠듯한."],
      ["Good point. What do you suggest?", '좋은 지적이에요. 어떻게 하면 좋을까요?', "Maybe we can push it back a week.", '일주일 미루면 어떨까요.', "push back = 미루다."]] },
    { c: 'work', t: '휴가 신청', d: '팀장님께 휴가를 말해요.', l: [
      ["Hi, did you need something?", '네, 무슨 일 있어요?', "Do you have a minute?", '잠깐 시간 있으세요?', "말을 꺼내기 전 정중하게 시간을 물어요."],
      ["Sure. What's up?", '그럼요. 무슨 일이에요?', "I'd like to take a day off next Friday.", '다음 주 금요일에 하루 쉬고 싶어요.', "take a day off = 하루 쉬다."],
      ["That should be fine. Enjoy your day off.", '괜찮을 거예요. 잘 쉬어요.', "Thank you. I'll finish my work before then.", '고맙습니다. 그 전에 일 끝낼게요.', "before then = 그 전에."]] },
    { c: 'work', t: '점심 메뉴', d: '동료와 점심을 먹으러 가요.', l: [
      ["Do you want to get lunch together?", '같이 점심 먹을래요?', "Sure. I'm starving.", '좋아요. 배고파 죽겠어요.', "starving = 몹시 배고픈."],
      ["How about the noodle place downstairs?", '아래층 국수집 어때요?', "Good idea. It's quick.", '좋아요. 빨리 나오잖아요.', "quick = 빠른."],
      ["Let's go before it gets crowded.", '붐비기 전에 가요.', "Let me grab my wallet.", '지갑 좀 챙길게요.', "grab = 얼른 챙기다."]] },
    { c: 'work', t: '퇴근 인사', d: '하루 일을 마치고 퇴근해요.', l: [
      ["Are you heading out?", '퇴근해요?', "Yes, I'm done for the day.", '네, 오늘 일 끝났어요.', "done for the day = 오늘 일 끝."],
      ["Lucky you. I still have a lot to do.", '좋겠다. 난 아직 할 게 많아요.', "Don't work too late.", '너무 늦게까지 일하지 마요.', "걱정해 주는 인사."],
      ["I'll try. See you tomorrow.", '노력해 볼게요. 내일 봐요.', "See you. Have a good night.", '봐요. 좋은 밤 보내요.', "저녁 인사는 Have a good night."]] },
    { c: 'work', t: '이메일 확인', d: '받은 메일을 아직 못 읽었어요.', l: [
      ["Did you get my email?", '제 메일 받았어요?', "Sorry, I haven't checked yet.", '미안해요, 아직 확인 못 했어요.', "haven't ~ yet = 아직 안 했다."],
      ["It's about tomorrow's meeting.", '내일 회의에 관한 거예요.', "I'll read it right now.", '지금 바로 읽을게요.', "right now = 지금 당장."],
      ["Please reply by noon.", '정오까지 답장 주세요.', "No problem. I'll get back to you soon.", '알겠어요. 곧 답 드릴게요.', "get back to you = 나중에 답을 주다."]] },
    { c: 'work', t: '발표 칭찬', d: '동료의 발표를 칭찬해요.', l: [
      ["How was my presentation?", '제 발표 어땠어요?', "It was really clear and helpful.", '정말 명확하고 도움이 됐어요.', "clear = 명확한, helpful = 도움이 되는."],
      ["I was so nervous.", '너무 떨렸어요.', "You didn't look nervous at all.", '전혀 떨려 보이지 않았어요.', "not ~ at all = 전혀 ~ 아니다."],
      ["Thanks. That means a lot.", '고마워요. 큰 힘이 돼요.', "You did a great job.", '정말 잘했어요.', "칭찬의 기본 You did a great job."]] },

    /* ---------- 학교·공부 ---------- */
    { c: 'school', t: '수업 질문', d: '수업 중에 선생님께 질문해요.', l: [
      ["Does anyone have any questions?", '질문 있는 사람?', "Could you explain that again?", '그거 다시 설명해 주실래요?', "다시 설명을 부탁할 때."],
      ["Which part?", '어느 부분이요?', "The last example, please.", '마지막 예시요.', "the last ~ = 마지막 ~."],
      ["Sure. Let me go over it slowly.", '그래요. 천천히 다시 볼게요.', "Thank you. Now I get it.", '고마워요. 이제 알겠어요.', "I get it = 이해했어요."]] },
    { c: 'school', t: '숙제 이야기', d: '친구와 숙제 이야기를 해요.', l: [
      ["Did you finish the homework?", '숙제 다 했어?', "Not yet. It's really hard.", '아직. 진짜 어려워.', "Not yet = 아직."],
      ["Do you want to do it together?", '같이 할래?', "That would help a lot.", '그럼 정말 도움 되겠다.', "help a lot = 큰 도움이 되다."],
      ["Let's meet at the library after class.", '수업 끝나고 도서관에서 만나자.', "Okay, see you there.", '좋아, 거기서 봐.', "장소를 받으면 see you there."]] },
    { c: 'school', t: '시험 끝', d: '시험이 끝나고 친구와 이야기해요.', l: [
      ["How did the test go?", '시험 어땠어?', "I think I did okay.", '그럭저럭 본 것 같아.', "did okay = 그럭저럭 했다."],
      ["The last question was so tricky.", '마지막 문제 너무 까다로웠어.', "I know. I had no idea.", '그러니까. 하나도 몰랐어.', "I had no idea = 전혀 몰랐다."],
      ["Let's forget about it and get some food.", '잊어버리고 뭐 먹으러 가자.', "Good idea. I'm so hungry.", '좋아. 너무 배고파.', "기분 전환 제안에 Good idea."]] },
    { c: 'school', t: '영어 공부 고민', d: '영어 공부법을 물어봐요.', l: [
      ["Your English is getting better!", '영어 실력이 늘고 있네요!', "Thanks, but speaking is still hard.", '고마워요, 그래도 말하기는 아직 어려워요.', "still = 여전히."],
      ["Try speaking a little every day.", '매일 조금씩 말해 봐요.', "That's what I'm trying to do.", '그게 제가 하려는 거예요.', "That's what ~ = 그게 바로 ~."],
      ["Don't be afraid of mistakes.", '실수를 두려워하지 마요.', "I'll keep that in mind.", '명심할게요.', "keep in mind = 명심하다."]] },
    { c: 'school', t: '책 빌리기', d: '도서관에서 책을 빌려요.', l: [
      ["Can I help you?", '도와드릴까요?', "I'd like to borrow this book.", '이 책 빌리고 싶어요.', "borrow = 빌리다."],
      ["Do you have your library card?", '도서관 카드 있어요?', "Yes, here it is.", '네, 여기 있어요.', "건넬 때 Here it is."],
      ["It's due in two weeks.", '반납은 이 주 후예요.', "Can I renew it online?", '온라인으로 연장할 수 있어요?', "renew = 연장하다."]] },
    { c: 'school', t: '조별 과제', d: '조원들과 역할을 나눠요.', l: [
      ["So how should we split the work?", '그럼 일을 어떻게 나눌까?', "I can do the research.", '내가 자료 조사할게.', "I can do ~ 로 맡을 일을 말해요."],
      ["Great. Who wants to make the slides?", '좋아. 슬라이드는 누가 만들래?', "I'll do it if nobody else wants to.", '아무도 안 하면 내가 할게.', "if nobody else ~ = 다른 사람이 안 하면."],
      ["You're the best!", '네가 최고야!', "Let's finish it by Thursday.", '목요일까지 끝내자.', "by + 날짜 = ~까지."]] },
    { c: 'school', t: '결석했어요', d: '어제 수업에 못 갔어요.', l: [
      ["You weren't in class yesterday.", '어제 수업에 없었네.', "I was sick. What did I miss?", '아팠어. 내가 뭘 놓쳤어?', "What did I miss? = 내가 뭘 놓쳤지?"],
      ["We learned a new chapter.", '새 단원 배웠어.', "Can I copy your notes?", '네 필기 좀 베껴도 돼?', "notes = 필기."],
      ["Sure, here you go.", '그럼, 여기.', "Thanks. You're a lifesaver.", '고마워. 네가 살렸다.', "lifesaver = 구세주. 크게 고마울 때."]] },
    { c: 'school', t: '동아리 가입', d: '관심 있는 동아리에 가입해요.', l: [
      ["Are you interested in our photo club?", '우리 사진 동아리에 관심 있어요?', "Yes! How can I join?", '네! 어떻게 가입해요?', "join = 가입하다."],
      ["Just fill out this form.", '이 양식만 작성하면 돼요.', "Do I need my own camera?", '제 카메라가 있어야 해요?', "my own = 내 것."],
      ["No, your phone is fine.", '아니요, 휴대폰이면 돼요.', "Great. I can't wait to start.", '좋아요. 빨리 시작하고 싶어요.', "I can't wait = 너무 기대돼요."]] },
    { c: 'school', t: '졸업 축하', d: '친구의 졸업을 축하해요.', l: [
      ["I finally graduated!", '드디어 졸업했어!', "Congratulations! I'm so proud of you.", '축하해! 네가 정말 자랑스러워.', "proud of you = 네가 자랑스러워."],
      ["Thanks for always supporting me.", '늘 응원해 줘서 고마워.', "You worked so hard for this.", '이걸 위해 정말 열심히 했잖아.', "worked hard = 열심히 했다."],
      ["Let's take a picture together.", '같이 사진 찍자.', "Sure. Say cheese!", '그래. 김치!', "사진 찍을 때 Say cheese!"]] },

    /* ---------- 여행·공항 ---------- */
    { c: 'travel', t: '체크인 카운터', d: '공항에서 탑승 수속을 해요.', l: [
      ["Can I see your passport, please?", '여권 보여 주시겠어요?', "Sure, here you go.", '네, 여기요.', "건네줄 때 here you go."],
      ["Do you have any bags to check?", '부칠 짐 있으세요?', "Just one suitcase.", '캐리어 하나요.', "check a bag = 짐을 부치다."],
      ["Would you like a window seat?", '창가 자리로 드릴까요?', "An aisle seat, please.", '통로 쪽 자리로 주세요.', "window seat = 창가, aisle seat = 통로."]] },
    { c: 'travel', t: '입국 심사', d: '도착한 나라에서 입국 심사를 받아요.', l: [
      ["What's the purpose of your visit?", '방문 목적이 뭔가요?', "I'm here on vacation.", '휴가 왔어요.', "출장이면 I'm here on business."],
      ["How long will you be staying?", '얼마나 머무세요?', "For one week.", '일주일이요.', "기간은 For + 기간."],
      ["Where are you staying?", '어디서 지내세요?', "At a hotel downtown.", '시내 호텔에서요.', "downtown = 시내."]] },
    { c: 'travel', t: '기내에서', d: '비행기 안에서 승무원에게 부탁해요.', l: [
      ["Would you like chicken or beef?", '치킨과 소고기 중 어느 걸로 드릴까요?', "Chicken, please.", '치킨으로 주세요.', "둘 중 고를 때 고른 것 + please."],
      ["Anything to drink?", '마실 건요?', "Could I have some water?", '물 좀 주실래요?', "Could I have ~? 는 정중한 부탁."],
      ["Here you are.", '여기 있어요.', "Could I also get a blanket?", '담요도 하나 주실 수 있어요?', "also = ~도."]] },
    { c: 'travel', t: '짐을 잃어버렸어요', d: '내 짐이 안 나왔어요.', l: [
      ["Can I help you?", '도와드릴까요?', "My bag didn't come out.", '제 가방이 안 나왔어요.', "짐 찾는 곳에서 쓰는 말."],
      ["What does it look like?", '어떻게 생겼나요?', "It's a large black suitcase.", '크고 검은 캐리어예요.', "크기 + 색 + 물건 순서."],
      ["We'll call you when we find it.", '찾으면 연락드릴게요.', "Thank you. Here's my number.", '고마워요. 제 번호예요.', "번호를 건넬 때 Here's my number."]] },
    { c: 'travel', t: '사진 부탁', d: '여행지에서 사진을 부탁해요.', l: [
      ["Excuse me, did you need something?", '저기요, 뭐 필요하세요?', "Could you take a picture of us?", '저희 사진 좀 찍어 주실래요?', "take a picture of ~ = ~의 사진을 찍다."],
      ["Sure. Which button do I press?", '그럼요. 어느 버튼 눌러요?', "Just tap the big white one.", '큰 흰색 버튼만 누르면 돼요.', "tap = 톡 누르다."],
      ["One, two, three!", '하나, 둘, 셋!', "Thank you! It looks great.", '고마워요! 잘 나왔네요.', "사진 잘 나왔을 때 It looks great."]] },
    { c: 'travel', t: '관광 안내소', d: '안내소에서 볼거리를 물어봐요.', l: [
      ["Welcome! How can I help?", '어서 오세요! 무엇을 도와드릴까요?', "What's worth seeing around here?", '이 근처에 볼 만한 게 뭐예요?', "worth seeing = 볼 만한."],
      ["The old castle is very popular.", '옛 성이 인기가 많아요.', "How do I get there?", '거기 어떻게 가요?', "How do I get there? = 가는 방법."],
      ["Take bus number ten.", '십 번 버스를 타세요.', "Could I have a map, please?", '지도 한 장 주실래요?', "지도·안내서 달라고 할 때."]] },
    { c: 'travel', t: '환전하기', d: '환전소에서 돈을 바꿔요.', l: [
      ["Next, please.", '다음 분이요.', "I'd like to exchange some money.", '돈을 좀 바꾸고 싶어요.', "exchange = 바꾸다, 환전하다."],
      ["Which currency?", '어느 화폐로요?', "Korean won to US dollars, please.", '한국 원을 미국 달러로요.', "A to B = A를 B로."],
      ["How would you like your bills?", '지폐는 어떻게 드릴까요?', "Some small bills, please.", '작은 지폐로 좀 주세요.', "bill = 지폐."]] },
    { c: 'travel', t: '비행기 지연', d: '탈 비행기가 늦어진대요.', l: [
      ["Attention please. Our flight is delayed.", '안내 말씀드립니다. 비행기가 지연됩니다.', "Excuse me, how long is the delay?", '실례지만, 얼마나 지연돼요?', "delay = 지연."],
      ["About two hours, I'm afraid.", '죄송하지만 두 시간쯤이요.', "Will I miss my connecting flight?", '갈아탈 비행기를 놓치게 될까요?', "connecting flight = 환승 비행기."],
      ["We'll put you on the next one.", '다음 편으로 바꿔 드릴게요.', "Okay, thank you for your help.", '알겠어요, 도와줘서 고마워요.', "곤란할 때 도와준 직원에게 인사."]] },
    { c: 'travel', t: '현지 맛집 묻기', d: '현지 사람에게 맛집을 물어요.', l: [
      ["Are you enjoying your trip?", '여행 즐거우세요?', "Yes! Where do locals like to eat?", '네! 현지 분들은 어디서 드세요?', "locals = 현지 사람들."],
      ["Try the market on Main Street.", '메인 스트리트 시장에 가 봐요.', "What should I try there?", '거기서 뭘 먹어 봐야 해요?', "try = 먹어 보다."],
      ["The fish tacos are amazing.", '생선 타코가 끝내줘요.', "I'll go there tonight. Thanks!", '오늘 밤에 가 볼게요. 고마워요!', "추천에 바로 실천 약속."]] },

    /* ---------- 호텔·숙소 ---------- */
    { c: 'hotel', t: '체크인', d: '호텔 프런트에서 체크인해요.', l: [
      ["Good evening. Checking in?", '안녕하세요. 체크인하세요?', "Yes, I have a reservation under Kim.", '네, 김으로 예약했어요.', "under + 이름 = 그 이름으로 예약."],
      ["For three nights, right?", '삼 박 맞으시죠?', "That's right.", '맞아요.', "확인 질문에 That's right."],
      ["Breakfast is from seven to ten.", '아침 식사는 일곱 시부터 열 시까지예요.', "Where is the breakfast room?", '식당은 어디예요?', "호텔 시설 위치 묻기."]] },
    { c: 'hotel', t: '방에 문제가 있어요', d: '방의 에어컨이 안 돼요.', l: [
      ["Front desk, how can I help you?", '프런트입니다, 무엇을 도와드릴까요?', "The air conditioner isn't working.", '에어컨이 작동을 안 해요.', "isn't working = 고장 났다."],
      ["I'm sorry. What's your room number?", '죄송합니다. 방 번호가요?', "It's room five oh two.", '오백이 호예요.', "방 번호 0 은 oh 라고 읽어요."],
      ["We'll send someone right away.", '바로 사람을 보낼게요.', "Thank you. I'll be in my room.", '고마워요. 방에 있을게요.', "기다릴 곳을 알려 줘요."]] },
    { c: 'hotel', t: '짐 맡기기', d: '체크아웃 후 짐을 맡겨요.', l: [
      ["Are you checking out?", '체크아웃하세요?', "Yes. Can I leave my bags here?", '네. 여기 짐 맡겨도 돼요?', "leave = 맡기다, 두다."],
      ["Sure. Until what time?", '그럼요. 몇 시까지요?', "Until about four o'clock.", '네 시쯤까지요.', "until = ~까지."],
      ["Here's your ticket.", '보관증 여기 있어요.', "Great. I'll pick them up later.", '좋아요. 이따 찾으러 올게요.', "pick up = 찾아가다."]] },
    { c: 'hotel', t: '수건 부탁', d: '방에 수건이 더 필요해요.', l: [
      ["Housekeeping. May I come in?", '객실 청소입니다. 들어가도 될까요?', "Sure. Could I get some extra towels?", '네. 수건 좀 더 주실 수 있어요?', "extra = 추가의."],
      ["Of course. How many?", '물론이죠. 몇 장이요?', "Two more, please.", '두 장 더 주세요.', "~ more = ~ 더."],
      ["Anything else?", '다른 건요?', "That's all. Thank you.", '그게 다예요. 고마워요.', "더 필요 없을 때 That's all."]] },
    { c: 'hotel', t: '늦은 체크아웃', d: '체크아웃을 조금 늦추고 싶어요.', l: [
      ["Good morning. How was your stay?", '좋은 아침이에요. 지내기 어떠셨어요?', "It was wonderful, thank you.", '정말 좋았어요, 고마워요.', "stay = 숙박."],
      ["Check-out is at eleven.", '체크아웃은 열한 시예요.', "Could I check out a little later?", '조금 늦게 체크아웃해도 될까요?', "a little later = 조금 늦게."],
      ["We can give you until one.", '한 시까지 드릴 수 있어요.', "That's very kind. Thank you.", '정말 친절하시네요. 고마워요.', "배려받았을 때 That's very kind."]] },
    { c: 'hotel', t: '근처 추천', d: '프런트에 근처 갈 곳을 물어요.', l: [
      ["Is there anything I can do for you?", '도와드릴 게 있을까요?', "Is there a good place for a walk nearby?", '근처에 산책하기 좋은 곳 있어요?', "a good place for ~ = ~하기 좋은 곳."],
      ["The river park is lovely at night.", '강변 공원이 밤에 예뻐요.', "Is it safe to walk there at night?", '밤에 걸어도 안전해요?', "safe = 안전한."],
      ["Yes, it's very safe.", '네, 아주 안전해요.', "Great. I'll check it out.", '좋아요. 가 볼게요.', "check it out = 가서 보다."]] },
    { c: 'hotel', t: '민박 주인과', d: '민박집 주인과 이야기해요.', l: [
      ["Welcome! Was it easy to find us?", '어서 와요! 찾기 쉬웠어요?', "Yes, your directions were very clear.", '네, 알려 주신 길이 아주 정확했어요.', "directions = 길 안내."],
      ["Here's the key to your room.", '방 열쇠예요.', "What time is the front door locked?", '현관문은 몇 시에 잠겨요?', "locked = 잠긴."],
      ["At midnight. Just text me if you're late.", '자정이요. 늦으면 문자 주세요.', "Okay. Thanks for everything.", '알겠어요. 여러모로 고마워요.', "Thanks for everything = 모든 것에 감사."]] },
    { c: 'hotel', t: '와이파이 안 돼요', d: '숙소 인터넷이 안 돼요.', l: [
      ["Hello, front desk.", '네, 프런트입니다.', "Hi, the wi-fi doesn't work in my room.", '안녕하세요, 제 방에서 와이파이가 안 돼요.', "doesn't work = 안 된다."],
      ["Did you enter the password on the card?", '카드에 있는 비밀번호 넣으셨어요?', "Yes, but it keeps disconnecting.", '네, 근데 자꾸 끊겨요.', "keeps ~ing = 계속 ~하다."],
      ["Let me reset it for you.", '다시 설정해 드릴게요.', "Thanks. It works now.", '고마워요. 이제 돼요.', "해결됐을 때 It works now."]] },
    { c: 'hotel', t: '모닝콜', d: '아침에 깨워 달라고 해요.', l: [
      ["Is there anything else tonight?", '오늘 밤 더 필요한 거 있으세요?', "Could I get a wake-up call?", '모닝콜 해 주실 수 있어요?', "wake-up call = 모닝콜."],
      ["Sure. What time?", '네. 몇 시요?', "At six thirty, please.", '여섯 시 반에요.', "six thirty = 여섯 시 삼십 분."],
      ["No problem. Good night.", '알겠습니다. 안녕히 주무세요.', "Thanks. Good night.", '고마워요. 안녕히 계세요.', "밤 인사 Good night."]] },

    /* ---------- 병원·약국 ---------- */
    { c: 'health', t: '약국에서', d: '약국에서 감기약을 사요.', l: [
      ["Hi, what can I help you with?", '안녕하세요, 무엇을 도와드릴까요?', "I have a bad cold.", '감기가 심하게 걸렸어요.', "have a cold = 감기에 걸리다."],
      ["Do you have a fever?", '열 있으세요?', "Yes, and my throat hurts.", '네, 그리고 목이 아파요.', "~ hurts = ~가 아프다."],
      ["Take this twice a day.", '이걸 하루에 두 번 드세요.', "Should I take it after meals?", '식후에 먹어야 해요?', "after meals = 식후에."]] },
    { c: 'health', t: '병원 접수', d: '병원에 처음 갔어요.', l: [
      ["Is this your first visit?", '처음 오셨어요?', "Yes, it is.", '네, 처음이에요.', "Is this ~? 에는 Yes, it is."],
      ["Please fill out this form.", '이 양식 작성해 주세요.', "Sure. Do you need my ID?", '네. 신분증 필요해요?', "ID = 신분증."],
      ["Yes, and your insurance card.", '네, 보험 카드도요.', "Here they are.", '여기 있어요.', "여러 개 건넬 때 Here they are."]] },
    { c: 'health', t: '증상 말하기', d: '의사 선생님께 어디가 아픈지 말해요.', l: [
      ["What seems to be the problem?", '어디가 불편하세요?', "I have a terrible headache.", '머리가 너무 아파요.', "headache = 두통. stomachache = 복통."],
      ["How long have you had it?", '언제부터 그랬어요?', "Since yesterday morning.", '어제 아침부터요.', "since = ~부터."],
      ["Get some rest and drink lots of water.", '푹 쉬고 물을 많이 드세요.', "Okay. Thank you, doctor.", '알겠어요. 고맙습니다, 선생님.', "의사에게는 doctor 라고 불러요."]] },
    { c: 'health', t: '다쳤어요', d: '넘어져서 발목을 다쳤어요.', l: [
      ["Oh no, are you okay?", '어머, 괜찮아요?', "I think I twisted my ankle.", '발목을 삔 것 같아요.', "twist my ankle = 발목을 삐다."],
      ["Can you walk?", '걸을 수 있어요?', "It hurts a lot when I walk.", '걸으면 많이 아파요.', "when I ~ = ~할 때."],
      ["Let me help you to a chair.", '의자까지 부축해 줄게요.', "Thank you. You're very kind.", '고마워요. 정말 친절하시네요.', "도움받았을 때 You're very kind."]] },
    { c: 'health', t: '치과 예약', d: '이가 아파서 치과에 전화해요.', l: [
      ["Bright Smile Dental. How can I help?", '브라이트 스마일 치과입니다.', "I have a toothache.", '이가 아파요.', "toothache = 치통."],
      ["Can you come in today?", '오늘 오실 수 있어요?', "Yes, as soon as possible.", '네, 최대한 빨리요.', "as soon as possible = 가능한 한 빨리."],
      ["How about four o'clock?", '네 시 어때요?', "Four is great. See you then.", '네 시 좋아요. 그때 봐요.', "See you then = 그때 봐요."]] },
    { c: 'health', t: '컨디션 안 좋은 날', d: '몸이 안 좋아 보인다는 말을 들었어요.', l: [
      ["You look pale. Are you okay?", '창백해 보여. 괜찮아?', "I don't feel very well.", '몸이 좀 안 좋아.', "feel well = 몸 상태가 좋다."],
      ["Maybe you should go home early.", '일찍 집에 가는 게 좋겠어.', "I think you're right.", '네 말이 맞는 것 같아.', "동의할 때 You're right."],
      ["Let me know if you need anything.", '필요한 거 있으면 말해.', "Thanks. I'll get some sleep.", '고마워. 잠 좀 잘게.', "get some sleep = 잠을 좀 자다."]] },
    { c: 'health', t: '운동 이야기', d: '건강을 위해 운동 이야기를 해요.', l: [
      ["You look healthy these days.", '요즘 건강해 보이네.', "I started working out.", '운동 시작했어.', "work out = 운동하다."],
      ["How often do you go?", '얼마나 자주 가?', "Three times a week.", '일주일에 세 번.', "횟수 + a week."],
      ["I should start too.", '나도 시작해야겠다.', "Let's go together sometime.", '언제 같이 가자.', "sometime = 언젠가."]] },
    { c: 'health', t: '처방전', d: '약국에 처방전을 내요.', l: [
      ["Do you have a prescription?", '처방전 있으세요?', "Yes, here it is.", '네, 여기 있어요.', "prescription = 처방전."],
      ["It'll take about ten minutes.", '십 분쯤 걸려요.', "Okay, I'll wait here.", '알겠어요, 여기서 기다릴게요.', "기다리겠다고 할 때."],
      ["Here's your medicine. Any questions?", '약 나왔어요. 궁금한 거 있으세요?', "Will it make me sleepy?", '졸리게 되나요?', "make me sleepy = 졸리게 하다."]] },
    { c: 'health', t: '건강 검진', d: '건강 검진을 받아요.', l: [
      ["Please take a deep breath.", '숨을 깊이 들이쉬세요.', "Like this?", '이렇게요?', "맞게 하는지 확인할 때 Like this?"],
      ["Perfect. Everything looks normal.", '좋아요. 다 정상이에요.', "That's a relief.", '다행이네요.', "relief = 안도. 걱정이 풀렸을 때."],
      ["Just try to sleep a bit more.", '잠만 조금 더 주무세요.', "I'll try. Thank you, doctor.", '노력해 볼게요. 고맙습니다, 선생님.', "조언을 받으면 I'll try."]] },

    /* ---------- 감정·맞장구 ---------- */
    { c: 'feel', t: '좋은 소식', d: '친구의 좋은 소식을 들어요.', l: [
      ["I got the job!", '나 합격했어!', "That's amazing! Congratulations!", '대박! 축하해!', "기쁜 소식엔 That's amazing!"],
      ["I start next month.", '다음 달부터 시작해.', "I knew you could do it.", '네가 해낼 줄 알았어.', "믿고 있었다는 따뜻한 말."],
      ["Let's celebrate this weekend!", '이번 주말에 축하하자!', "Sounds great. It's on me.", '좋아. 내가 쏠게.', "It's on me = 내가 살게."]] },
    { c: 'feel', t: '위로하기', d: '속상한 친구를 위로해요.', l: [
      ["I failed my driving test again.", '운전면허 시험 또 떨어졌어.', "Oh no, I'm sorry to hear that.", '아이고, 정말 안됐다.', "나쁜 소식엔 I'm sorry to hear that."],
      ["I'm so upset.", '너무 속상해.', "Don't be too hard on yourself.", '너무 자책하지 마.', "hard on yourself = 자신에게 엄격한."],
      ["Thanks. I'll try again next month.", '고마워. 다음 달에 다시 볼게.', "You'll pass next time. I'm sure.", '다음엔 붙을 거야. 확실해.', "확신을 주는 응원."]] },
    { c: 'feel', t: '맞장구치기', d: '친구 이야기에 맞장구를 쳐요.', l: [
      ["This summer is way too hot.", '올여름 너무 덥다.', "Tell me about it.", '내 말이.', "Tell me about it = 완전 공감해."],
      ["I can't sleep at night.", '밤에 잠을 못 자.', "Same here.", '나도 그래.', "Same here = 나도 마찬가지."],
      ["I want to go somewhere cool.", '시원한 데 가고 싶다.', "Me too. Let's go to the mountains.", '나도. 산에 가자.', "Me too 로 공감 + 제안."]] },
    { c: 'feel', t: '놀람', d: '깜짝 놀랄 소식을 들어요.', l: [
      ["Guess what? I'm moving to Canada.", '있잖아, 나 캐나다로 이사 가.', "No way! Are you serious?", '말도 안 돼! 진짜야?', "No way! = 말도 안 돼!"],
      ["Yes, next spring.", '응, 내년 봄에.', "Wow, I'm going to miss you.", '와, 너 보고 싶을 거야.', "going to miss you = 보고 싶을 거야."],
      ["We can video chat every week.", '매주 영상 통화하면 되지.', "You'd better keep that promise.", '그 약속 꼭 지켜야 해.', "You'd better ~ = ~하는 게 좋을 거야."]] },
    { c: 'feel', t: '고마움 전하기', d: '이사를 도와준 친구에게 고마움을 전해요.', l: [
      ["I heard you needed help moving.", '이사 도움 필요하다며.', "Yes, thank you so much for coming.", '응, 와 줘서 정말 고마워.', "Thank you for ~ing = ~해 줘서 고마워."],
      ["It's no big deal.", '별거 아니야.', "I really appreciate it.", '정말 고마워.', "appreciate = 고맙게 여기다. 진심을 담을 때."],
      ["Just buy me dinner later.", '나중에 저녁이나 사.', "Deal! Anything you want.", '좋아! 뭐든지.', "Deal = 좋아, 콜."]] },
    { c: 'feel', t: '사과하기', d: '친구에게 실수를 사과해요.', l: [
      ["You forgot my birthday.", '너 내 생일 잊었지.', "I'm so sorry. I feel terrible.", '정말 미안해. 너무 미안하다.', "I feel terrible = 마음이 너무 안 좋아."],
      ["It's okay. It's not a big deal.", '괜찮아. 별일 아니야.', "Let me make it up to you.", '내가 만회할게.', "make it up to you = 보상하다, 만회하다."],
      ["How?", '어떻게?', "I'll take you out for dinner tonight.", '오늘 밤 저녁 살게.', "take you out = 데리고 나가서 사 주다."]] },
    { c: 'feel', t: '긴장될 때', d: '발표 전에 너무 떨려요.', l: [
      ["Are you ready for your speech?", '발표 준비됐어?', "I'm so nervous.", '너무 떨려.', "nervous = 긴장한."],
      ["You've practiced a lot.", '연습 많이 했잖아.', "I know, but my hands are shaking.", '알아, 근데 손이 떨려.', "shaking = 떨리는."],
      ["Take a deep breath. You'll be great.", '숨 깊게 쉬어. 잘할 거야.', "Thanks. That helps a lot.", '고마워. 큰 힘이 돼.', "응원 덕분에 힘이 날 때."]] },
    { c: 'feel', t: '칭찬하기', d: '친구의 새 헤어스타일을 칭찬해요.', l: [
      ["I got a haircut.", '나 머리 잘랐어.', "It looks great on you!", '정말 잘 어울려!', "look great on you = 잘 어울린다."],
      ["Really? I wasn't sure about it.", '진짜? 좀 걱정했는데.', "Seriously, it suits you.", '진심으로, 너한테 딱이야.', "suit = 어울리다."],
      ["Thanks. You made my day.", '고마워. 덕분에 기분 좋다.', "You're welcome. It's true.", '천만에. 사실인걸.', "You made my day = 덕분에 행복해."]] },
    { c: 'feel', t: '심심할 때', d: '주말에 할 일이 없어 심심해요.', l: [
      ["What are you doing?", '뭐 해?', "Nothing. I'm so bored.", '아무것도. 너무 심심해.', "bored = 심심한."],
      ["Want to go for a walk?", '산책 갈래?', "That's a great idea.", '좋은 생각이야.', "제안에 크게 찬성."],
      ["Meet me at the park in ten minutes.", '십 분 뒤 공원에서 보자.', "Okay, I'm on my way.", '응, 지금 갈게.', "바로 출발할 때 I'm on my way."]] },

    /* ---------- 집·이웃 ---------- */
    { c: 'home', t: '이웃에게 인사', d: '새로 이사 온 이웃과 인사해요.', l: [
      ["Hi, I just moved in next door.", '안녕하세요, 옆집에 막 이사 왔어요.', "Welcome to the neighborhood!", '동네에 오신 걸 환영해요!', "neighborhood = 동네."],
      ["Thanks! I'm still unpacking.", '고마워요! 아직 짐 푸는 중이에요.', "Let me know if you need anything.", '필요한 거 있으면 말씀하세요.', "도움을 제안하는 만능 표현."],
      ["That's very kind. Is there a good bakery nearby?", '친절하시네요. 근처에 좋은 빵집 있어요?', "Yes, there's one on the corner.", '네, 모퉁이에 하나 있어요.', "on the corner = 모퉁이에."]] },
    { c: 'home', t: '층간 소음', d: '윗집에 조용히 해 달라고 부탁해요.', l: [
      ["Oh, hi! Can I help you?", '아, 안녕하세요! 무슨 일이세요?', "Sorry to bother you so late.", '늦게 찾아와서 죄송해요.', "Sorry to bother you = 방해해서 죄송해요."],
      ["Is something wrong?", '무슨 문제 있나요?', "Could you keep it down a little?", '조금만 조용히 해 주실래요?', "keep it down = 소리를 줄이다."],
      ["Oh, I'm so sorry. We'll be quiet.", '아, 정말 죄송해요. 조용히 할게요.', "Thank you for understanding.", '이해해 주셔서 고마워요.', "부탁을 들어줬을 때 인사."]] },
    { c: 'home', t: '아침 준비', d: '가족과 아침을 준비해요.', l: [
      ["Good morning! Did you sleep well?", '좋은 아침! 잘 잤어?', "Yes, I slept like a baby.", '응, 아주 푹 잤어.', "slept like a baby = 아기처럼 푹 잤다."],
      ["What do you want for breakfast?", '아침 뭐 먹을래?', "Toast and eggs sound good.", '토스트랑 계란 좋겠다.', "~ sound good = ~ 좋겠다."],
      ["Can you set the table?", '상 좀 차려 줄래?', "Sure, I'll get the plates.", '응, 접시 가져올게.', "set the table = 상을 차리다."]] },
    { c: 'home', t: '집안일 나누기', d: '룸메이트와 집안일을 나눠요.', l: [
      ["The kitchen is a mess.", '부엌이 엉망이야.', "I'll do the dishes tonight.", '오늘 밤엔 내가 설거지할게.', "do the dishes = 설거지하다."],
      ["Thanks. I'll take out the trash.", '고마워. 난 쓰레기 버릴게.', "Great. Can you vacuum tomorrow?", '좋아. 내일 청소기 돌려 줄래?', "vacuum = 청소기를 돌리다."],
      ["No problem.", '문제없어.', "Let's keep it clean from now on.", '이제부터 깨끗하게 쓰자.', "from now on = 이제부터."]] },
    { c: 'home', t: '택배 받아 주기', d: '이웃이 택배를 맡아 줬어요.', l: [
      ["Hi! I have a package for you.", '안녕하세요! 택배 맡아 놨어요.', "Oh, thank you for taking it.", '아, 받아 주셔서 고마워요.', "taking it = 받아 준 것."],
      ["It came this afternoon.", '오늘 오후에 왔어요.', "I'm sorry for the trouble.", '번거롭게 해서 죄송해요.', "for the trouble = 수고를 끼쳐서."],
      ["No trouble at all.", '전혀 번거롭지 않아요.', "Let me know if I can return the favor.", '저도 도와드릴 일 있으면 말씀하세요.', "return the favor = 신세를 갚다."]] },
    { c: 'home', t: '반려동물 산책', d: '공원에서 강아지 이야기를 해요.', l: [
      ["Your dog is so cute!", '강아지 정말 귀엽네요!', "Thank you! His name is Coco.", '고마워요! 이름은 코코예요.', "반려동물 소개 His/Her name is ~."],
      ["Can I pet him?", '쓰다듬어도 돼요?', "Sure, he loves people.", '그럼요, 사람을 좋아해요.', "pet = 쓰다듬다."],
      ["How old is he?", '몇 살이에요?', "He's three years old.", '세 살이에요.', "나이는 ~ years old."]] },
    { c: 'home', t: '주말 늦잠', d: '주말 아침 가족과 이야기해요.', l: [
      ["You're finally up!", '드디어 일어났구나!', "I slept in today.", '오늘 늦잠 잤어.', "sleep in = 늦잠 자다 (일부러)."],
      ["It's almost noon.", '거의 열두 시야.', "I know. I needed the rest.", '알아. 쉬어야 했어.', "needed the rest = 휴식이 필요했다."],
      ["Let's go out for brunch.", '브런치 먹으러 나가자.', "Give me ten minutes to get ready.", '준비하게 십 분만 줘.', "get ready = 준비하다."]] },
    { c: 'home', t: '고장 수리', d: '관리인에게 고장을 알려요.', l: [
      ["Hello, building office.", '네, 관리실입니다.', "Hi, my sink is leaking.", '안녕하세요, 싱크대에서 물이 새요.', "leak = 새다."],
      ["Which apartment are you in?", '몇 호세요?', "I'm in three oh five.", '삼백오 호예요.', "호수의 0 은 oh."],
      ["I'll come up in an hour.", '한 시간 뒤에 올라갈게요.', "Thanks. I'll be home.", '고마워요. 집에 있을게요.', "집에 있겠다고 알려 줘요."]] },
    { c: 'home', t: '저녁 요리', d: '가족과 저녁을 만들어요.', l: [
      ["What smells so good?", '뭔데 이렇게 냄새가 좋아?', "I'm making kimchi stew.", '김치찌개 끓이는 중이야.', "making = 만드는 중."],
      ["Can I help?", '도와줄까?', "Could you cut the onions?", '양파 좀 썰어 줄래?', "cut = 자르다, 썰다."],
      ["Sure. When will it be ready?", '그래. 언제 다 돼?', "In about twenty minutes.", '이십 분쯤 뒤에.', "In about ~ = 대략 ~ 후에."]] }
  ];
})();
