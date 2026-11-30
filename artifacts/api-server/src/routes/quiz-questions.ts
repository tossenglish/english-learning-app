export type QuizQuestion = {
  id: string;
  passage?: string; // 읽기 지문 (지문이 없는 일반 퀴즈는 생략 가능)
  text: string;
  choices: string[];
  answer: number;
  explanation: string;
};

const COMPOSTING_PASSAGE = `To feed the world's growing population, billions of tons of food are produced each year. Unfortunately, much of it goes to waste-about one-fifth of the food produced globally every year. This negatively impacts world hunger, but it is an environmental problem as well. It increases the size of landfills and contributes to climate change by creating greenhouse gases. Then how can we help reduce the food waste? One effective way is through composting.

Composting is a process in which microorganisms, like bacteria, decompose food waste. To compost effectively, green materials like fruit peels or egg shells and brown materials like dry leaves are collected. After layering the green and brown materials in a container, the mixture must be given water and oxygen. Turning the compost pile weekly lets oxygen in, which helps microorganisms break down the waste. As the waste breaks down, heat is produced, which speeds up the process. After several months, the compost becomes dark, nutrient-rich soil.

The benefits of composting are huge. To start, it can reduce the amount of waste in landfills. In the United States, for example, composting food scraps and garden waste could reduce landfill waste by 28%. As a result, many countries have national policies aimed at reducing organic waste sent to landfills and increasing the recycling of materials. Additionally, composting reduces the need for chemical fertilizers, which can be harmful to the environment. Nutrient-rich compost, referred to as "black gold" offers an environmentally friendly alternative. It contains the primary nutrients that crops need. Furthermore, composting reduces methane gas from landfills, a greenhouse gas that contributes to climate change.

Composting is a simple action that will help build a more sustainable future. By preventing resources from being wasted today, we help ensure that these resources will be available for our future needs.`;

export const quizQuestions: QuizQuestion[] = [
  {
    id: "composting-q1",
    passage: COMPOSTING_PASSAGE,
    text: "1. What is the main purpose of the passage?",
    choices: [
      "To explain how chemical fertilizers increase global food production",
      "To describe the process and environmental benefits of composting food waste",
      "To criticize national policies regarding landfill management in the United States",
      "To compare different species of bacteria used in modern agriculture",
    ],
    answer: 1,
    explanation:
      "글의 목적 파악: 음식물 쓰레기 문제를 해결하기 위한 퇴비화(composting)의 과정과 환경적 이점을 설명하는 글입니다.",
  },
  {
    id: "composting-q2",
    passage: COMPOSTING_PASSAGE,
    text: "2. According to the first paragraph, approximately what fraction of the world's produced food goes to waste each year?",
    choices: [
      "One-third (1/3)",
      "One-fourth (1/4)",
      "One-fifth (1/5)",
      "Nearly half (1/2)",
    ],
    answer: 2,
    explanation:
      "세부 정보 확인: 첫째 문단에서 매년 전 세계 생산 식량의 약 5분의 1(about one-fifth)이 버려진다고 언급되어 있습니다.",
  },
  {
    id: "composting-q3",
    passage: COMPOSTING_PASSAGE,
    text: "3. Which of the following is NOT mentioned as a negative consequence of food waste in the first paragraph?",
    choices: [
      "It worsens world hunger.",
      "It makes landfills larger.",
      "It causes soil erosion in farming areas.",
      "It contributes to climate change through greenhouse gases.",
    ],
    answer: 2,
    explanation:
      "내용 일치 여부: 세계 기아 악화(A), 매립지 규모 증가(B), 온실가스 배출로 인한 기후 변화(D)는 언급되었으나 토양 침식(C)은 언급되지 않았습니다.",
  },
  {
    id: "composting-q4",
    passage: COMPOSTING_PASSAGE,
    text: '4. In the composting process, what are examples of "green materials" and "brown materials," respectively?',
    choices: [
      "Dry leaves / fruit peels",
      "Fruit peels / egg shells",
      "Egg shells / dry leaves",
      "Nutrient-rich soil / bacteria",
    ],
    answer: 2,
    explanation:
      "세부 정보 확인: 둘째 문단에서 녹색 재료(green materials)의 예로 과일 껍질(fruit peels)이나 달걀 껍데기(egg shells)를, 갈색 재료(brown materials)의 예로 마른 잎(dry leaves)을 들고 있습니다.",
  },
  {
    id: "composting-q5",
    passage: COMPOSTING_PASSAGE,
    text: "5. Why is it important to turn the compost pile weekly?",
    choices: [
      "To cool down the mixture so bacteria do not die",
      "To allow oxygen in, helping microorganisms break down the waste",
      "To separate the green materials from the brown materials",
      "To prevent water from evaporating out of the container",
    ],
    answer: 1,
    explanation:
      "원인 및 목적 파악: 매주 퇴비 더미를 뒤집어 주면(Turning the compost pile weekly) 산소가 유입되어 미생물이 쓰레기를 분해하는 데 도움이 됩니다.",
  },
  {
    id: "composting-q6",
    passage: COMPOSTING_PASSAGE,
    text: "6. What accelerates the breakdown of waste inside a compost pile?",
    choices: [
      "Adding chemical fertilizers to the container",
      "Keeping the pile in a cold, dark environment",
      "The heat generated as microorganisms decompose the waste",
      "Removing all moisture after the first week",
    ],
    answer: 2,
    explanation:
      "세부 정보 확인: 쓰레기가 분해되면서 발생하는 열(heat is produced)이 분해 과정을 가속화(speeds up the process)합니다.",
  },
  {
    id: "composting-q7",
    passage: COMPOSTING_PASSAGE,
    text: "7. How much could landfill waste in the United States be reduced by composting food scraps and garden waste?",
    choices: ["By 20%", "By 28%", "By 50%", "By 72%"],
    answer: 1,
    explanation:
      "세부 수치 확인: 셋째 문단에서 미국의 경우 음식물 찌꺼기와 정원 쓰레기를 퇴비화하면 매립지 쓰레기를 28%까지 줄일 수 있다고 명시되어 있습니다.",
  },
  {
    id: "composting-q8",
    passage: COMPOSTING_PASSAGE,
    text: '8. Why is finished compost referred to as "black gold" in the third paragraph?',
    choices: [
      "Because it is sold at a high price to foreign countries",
      "Because it is dark, rich in primary crop nutrients, and eco-friendly",
      "Because it is made from rare minerals found deep underground",
      "Because it completely eliminates the need to water crops",
    ],
    answer: 1,
    explanation:
      "어휘의 비유적 의미 파악: 완성된 어두운 색의 퇴비는 작물에 필요한 주요 영양소를 함유하고 있으며 화학 비료를 대체할 친환경 대안이므로 '검은 황금(black gold)'이라 불립니다.",
  },
  {
    id: "composting-q9",
    passage: COMPOSTING_PASSAGE,
    text: "9. Which specific greenhouse gas produced by landfills is reduced through composting?",
    choices: [
      "Methane gas",
      "Oxygen gas",
      "Nitrogen gas",
      "Carbon monoxide",
    ],
    answer: 0,
    explanation:
      "세부 정보 확인: 셋째 문단 마지막 문장에서 퇴비화가 매립지에서 발생하는 온실가스인 메탄가스(methane gas)를 줄여준다고 설명합니다.",
  },
  {
    id: "composting-q10",
    passage: COMPOSTING_PASSAGE,
    text: "10. What can be inferred from the final paragraph about building a sustainable future?",
    choices: [
      "Only governments have the power to stop food waste through strict laws.",
      "Composting requires advanced technology that will only be available in the future.",
      "Conserving today's resources through simple habits like composting protects future resource availability.",
      "Producing more food every year is the only way to meet future population needs.",
    ],
    answer: 2,
    explanation:
      "추론적 이해: 마지막 문단에서 오늘 자원이 낭비되는 것을 막음으로써 미래에 필요한 자원을 확보할 수 있다고 강조하고 있습니다.",
  },
];

export const quizQuestionCount = quizQuestions.length;
export const quizQuestionVersion = "composting-rc-v1";