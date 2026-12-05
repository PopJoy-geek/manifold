// Each entry pairs a definition with a reading or action in the laboratory.
const topics = {
  diagram: {
    title: ['怎样读时空图？', 'How do I read a spacetime diagram?'],
    entries: [
      ['事件 q = (ct, x, y, z)', 'Event q = (ct, x, y, z)',
        '事件记录一件事发生的时刻和地点。比如在原点打开手电筒是一个事件，光到达墙面是另一个事件。',
        'An event records when and where something happens. Switching on a torch at the origin is one event. Its light reaching a wall is another.'],
      ['坐标轴、光秒与 1+1', 'Axes, light-seconds and 1+1',
        'c 是光速，ct 把时间换成距离单位。1 光秒（ls）是光在 1 秒内走过的距离。在默认图上向上读时间，向右读位置。1+1 表示画出一个空间方向和一个时间方向；2+1 多画一个空间方向。',
        'c is the speed of light. Multiplying time by c puts it in distance units. A light-second (ls) is how far light travels in one second. On the default plot, read time upwards and position to the right. A 1+1 diagram shows one space axis and one time axis; 2+1 adds another space axis.'],
      ['世界线', 'Worldline',
        '同一物体经历的一串事件连成它的世界线。在实验室的 x–ct 图中，静止钟始终处于同一位置，线是竖直的。线向右偏表示 x 随时间增大。',
        'A worldline joins events experienced by one object. A clock at rest stays at the same x, so its line in the lab x–ct plot is vertical. A line leaning right moves toward larger x.'],
    ],
  },
  clocks: {
    title: ['两只钟各自在测什么？', 'What do the clocks measure?'],
    entries: [
      ['坐标时 t 与固有时 τ', 'Coordinate time t and proper time τ',
        '坐标时由同一参考系中各处校准好的钟给出；固有时是沿一条世界线随身携带的钟实际走过的时间。实验让两只钟一起出发，在实验室系的同一结束时刻比较读数。',
        'Coordinate time comes from synchronized clocks throughout one frame. Proper time is elapsed time on a clock carried along one worldline. The two clocks start together and are compared at the same final lab time.'],
      ['时钟速度 v/c 与时间膨胀', 'Clock speed v/c and time dilation',
        '0.6 表示光速的 60%。匀速钟满足 Δτ = Δt √(1 − v²/c²)。例如实验室经过 5 秒，运动钟走过 5 × √(1 − 0.6²) = 4 秒。',
        'A speed of 0.6 means 60% of the speed of light. An inertial clock accumulates Δτ = Δt √(1 − v²/c²). In five lab seconds at 0.6c it records 5 × √(1 − 0.6²) = 4 seconds.'],
      ['惯性系 S、S′ 与 β', 'Inertial frames S, S′ and β',
        '惯性系是一套相对匀速运动的尺和钟。S 是实验室系，β 是 S′ 相对 S 的速度除以 c，负号表示沿负 x 方向运动。切换 S / S′ 可对照同一个事件的两种坐标。',
        'An inertial frame assigns positions and times using rulers and synchronized clocks in uniform motion. S is the lab. β gives the speed and direction of S′ relative to S in units of c. Switch S / S′ to compare the coordinates of one event.'],
      ['洛伦兹因子 γ 与四速度 U', 'Lorentz factor γ and four-velocity U',
        'γ = 1/√(1 − β²) 描述两个惯性系之间如何换算时间和位置。β = 0.6 时 γ = 1.25。四速度 U 记录物体自己的钟每走一秒，四个时空坐标各改变多少。',
        'γ = 1/√(1 − β²) enters the conversion of time and position between inertial frames. At β = 0.6 it equals 1.25. Four-velocity U gives the rates at which all four coordinates change per second on the object’s own clock.'],
    ],
  },
  causal: {
    title: ['光锥和间隔的正负号是什么意思？', 'What do the cone and interval sign mean?'],
    entries: [
      ['闵可夫斯基度规 g 与间隔 Δs²', 'Minkowski metric g and interval Δs²',
        '这里的平直时空用 Δs² = −(cΔt)² + Δx² + Δy² + Δz² 比较两个事件。换惯性系后这个数相同。例如相隔 5 秒、仅沿 x 相距 3 光秒的事件，间隔为 −25 + 9 = −16 光秒²。',
        'In flat spacetime Δs² = −(cΔt)² + Δx² + Δy² + Δz² compares two events. Every inertial frame gives the same value. Five seconds and three light-seconds apart along x give −25 + 9 = −16 ls².'],
      ['类时、类光、类空与光锥', 'Timelike, null, spacelike and the light cone',
        '从选中事件发出的光划出未来光锥，能在该事件到达的光划出过去光锥。两不同事件之间，间隔为负表示可用低于光速的信号连接；为零表示可由光连接；为正表示光也来不及。判断时要用全部空间坐标。',
        'Outgoing light defines the future cone and incoming light defines the past cone. For distinct events a negative interval permits a slower-than-light connection, zero permits a light ray, and a positive value puts the events too far apart for a light signal. Include all three space coordinates.'],
    ],
  },
  views: {
    title: ['投影、固定坐标和空间切片有何区别？', 'How do projection, section and spatial slice differ?'],
    entries: [
      ['投影与固定坐标截面', 'Projection and fixed-coordinate section',
        '投影保留事件，只把选中的轴画出来。试选沿 y 传播的 Ray C：在 x–ct 图上它看似竖直，因为它的 x 一直为零。固定 y = z = 0 则只保留满足条件的事件，这条光线只剩出发点。',
        'Projection keeps the events and draws only the chosen axes. Select Ray C, which travels along y. Its x–ct projection is vertical because x stays zero. Fixing y = z = 0 keeps only events at those coordinates, leaving just the departure of this ray.'],
      ['空间切片、F 与诱导度规 γ', 'Spatial slice, F and induced metric γ',
        '设置 F = ct 并固定它的值，相当于在当前系的某个时刻拍一张三维快照。每个交点表示物体当时的位置。法向量垂直于切片；其平方范数小于零时切片为类空。γ 给出切片内部的小距离，这里的单位矩阵对应普通三维勾股公式。',
        'Holding F = ct fixed takes a three-dimensional snapshot at one time in the current frame. An intersection locates an object in that snapshot. The normal is perpendicular to the slice. A negative squared norm of the normal makes the slice spacelike. The induced metric γ measures distances within it; here the identity matrix gives the usual Pythagorean rule.'],
    ],
  },
  observer: {
    title: ['怎样读切向量、标架和误差？', 'How do I read the tangent, frame and errors?'],
    entries: [
      ['λ、切向量 u = dq/dλ 与 g(u,u)', 'λ, the tangent u = dq/dλ and g(u,u)',
        'λ 给轨迹上的事件排序，本实验按实验室经过的秒数定标。切向量表示 λ 增加时四个坐标的变化率。g(u,u) 用度规测量该方向：运动钟为负，光线为零。光线上仍可用 λ 排序，固有时始终为零。',
        'λ orders points along a trajectory and is scaled here by elapsed lab seconds. The tangent gives the rate of change of all four coordinates. Its squared norm g(u,u) is negative for a clock and zero for light. A light ray has a usable λ even though its elapsed proper time is zero.'],
      ['观察者四速度 U 与空间基 e1、e2、e3', 'Observer four-velocity U and spatial axes e1, e2, e3',
        'U 是观察者按自身固有时测得的四维运动方向，满足 g(U,U) = −1。三根空间基是观察者手边三把互相垂直的单位尺。切换观察者可以读出同一切向量在这套钟和尺上的分量。',
        'U is the observer’s four-dimensional direction per unit proper time, with g(U,U) = −1. The spatial basis consists of three perpendicular unit rulers carried by that observer. Change observer to read the same tangent against a different clock and rulers.'],
      ['采样、插值与数值诊断', 'Samples, interpolation and numerical diagnostics',
        '求解器逐步算出的点是样本。游标落在两点之间时，程序在该段内估算位置，称为插值。RK 误差估计比较不同步长的解；标架残差和 |g(k,k)| 分别衡量标架关系与光线方向偏离理论值的程度，理想值为零。',
        'Samples are points calculated by the solver. Interpolation estimates a position between them on one continuous segment. The RK error estimate compares numerical steps of different sizes. Frame residuals and |g(k,k)| measure departures from the ideal frame relations and null directions; their ideal values are zero.'],
    ],
  },
};

// All strings are authored locally. Both translations stay in the same
// disclosure so changing language preserves its open state and keyboard focus.
const pair = (zh, en) => `<span lang="zh">${zh}</span><span lang="en">${en}</span>`;
export function conceptHelp(key) {
  const { title, entries } = topics[key];
  return `<details class="st-help" data-concept="${key}"><summary>${pair(...title)}</summary><dl>${entries.map(([zh, en, meaningZh, meaningEn]) =>
    `<dt>${pair(zh, en)}</dt><dd>${pair(meaningZh, meaningEn)}</dd>`).join('')}</dl></details>`;
}
