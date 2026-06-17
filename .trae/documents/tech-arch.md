## 1. 架构设计

```mermaid
graph TD
    subgraph "前端应用层"
        A["主工作台组件"]
        B["字形列表组件"]
        C["Canvas编辑器组件"]
        D["可变轴面板组件"]
        E["文本预览组件"]
        F["顶部工具栏组件"]
    end

    subgraph "状态管理层 (Zustand)"
        G["应用状态Store"]
        H["字形数据Store"]
        I["可变字体Store"]
        J["项目Store"]
    end

    subgraph "核心逻辑层"
        K["贝塞尔曲线引擎"]
        L["布尔运算模块"]
        M["可变字体插值器"]
        N["文本排版引擎"]
        O["变换操作模块"]
    end

    subgraph "数据存储层"
        P["IndexedDB (本地数据库)"]
        Q["LocalStorage (UI配置)"]
        R["File System API (文件导入导出)"]
    end

    subgraph "外部依赖"
        S["opentype.js (字体解析)"]
        T["lucide-react (图标库)"]
        U["paper.js (可选：矢量操作辅助)"]
    end

    A --> G
    B --> H
    C --> K
    C --> O
    D --> I
    D --> M
    E --> N
    J --> P
    I --> S
    K --> L
```

## 2. 技术描述

### 2.1 技术栈选型

| 层级 | 技术选型 | 版本 | 用途说明 |
|------|----------|------|----------|
| 构建工具 | Vite | ^5.0.0 | 快速开发构建，支持热更新 |
| 前端框架 | React | ^18.2.0 | 组件化UI开发 |
| 语言 | TypeScript | ^5.3.0 | 类型安全，提升代码可维护性 |
| 样式方案 | Tailwind CSS | ^3.4.0 | 原子化CSS，快速构建UI |
| 状态管理 | Zustand | ^4.4.0 | 轻量级状态管理，跨组件状态共享 |
| 路由 | React Router | ^6.20.0 | 单页路由（单页应用可选） |
| 字体解析 | opentype.js | ^1.3.4 | 解析OTF/TTF/WOFF2字体文件 |
| 图标库 | lucide-react | ^0.294.0 | 高质量线性图标 |
| 画布渲染 | HTML5 Canvas API | - | 原生Canvas进行矢量渲染 |
| 本地存储 | IndexedDB API | - | 大容量项目数据持久化 |

### 2.2 项目结构

```
src/
├── components/
│   ├── layout/
│   │   ├── AppLayout.tsx          # 主布局容器
│   │   ├── ResizablePanel.tsx     # 可拖拽调整面板
│   │   └── Toolbar.tsx            # 顶部工具栏
│   ├── glyph-list/
│   │   ├── GlyphList.tsx          # 字形列表
│   │   ├── GlyphItem.tsx          # 字形项
│   │   └── GlyphSearch.tsx        # 字形搜索
│   ├── canvas-editor/
│   │   ├── CanvasEditor.tsx       # 主编辑器
│   │   ├── BezierHandles.tsx      # 贝塞尔控制柄渲染
│   │   ├── GridSystem.tsx         # 网格与参考线
│   │   └── LayerManager.tsx       # 图层管理
│   ├── variable-axis/
│   │   ├── AxisPanel.tsx          # 可变轴面板
│   │   ├── AxisSlider.tsx         # 轴滑块组件
│   │   ├── FontSelector.tsx       # 字体选择器
│   │   └── InstanceSelector.tsx   # 命名实例选择
│   ├── text-preview/
│   │   ├── TextPreview.tsx        # 文本预览区
│   │   ├── TypographyControls.tsx # 排版参数控制
│   │   └── CompareMode.tsx        # 比较模式视图
│   └── shared/
│       ├── Button.tsx             # 通用按钮
│       ├── Slider.tsx             # 通用滑块
│       ├── Modal.tsx              # 模态框
│       └── ContextMenu.tsx        # 右键菜单
├── hooks/
│   ├── useCanvas.ts               # Canvas操作Hook
│   ├── useBezier.ts               # 贝塞尔曲线Hook
│   ├── useVariableFont.ts         # 可变字体Hook
│   ├── useProject.ts              # 项目管理Hook
│   └── useIndexedDB.ts            # IndexedDB Hook
├── store/
│   ├── useAppStore.ts             # 应用全局状态
│   ├── useGlyphStore.ts           # 字形数据状态
│   ├── useFontStore.ts            # 字体数据状态
│   └── useProjectStore.ts         # 项目状态
├── utils/
│   ├── bezier/
│   │   ├── curve.ts               # 贝塞尔曲线计算
│   │   ├── intersection.ts        # 曲线相交计算
│   │   └── subdivision.ts         # 曲线细分
│   ├── boolean/
│   │   ├── union.ts               # 并集运算
│   │   ├── difference.ts          # 差集运算
│   │   ├── intersection.ts        # 交集运算
│   │   └── xor.ts                 # 排除运算
│   ├── transform/
│   │   ├── matrix.ts              # 变换矩阵
│   │   ├── scale.ts               # 缩放
│   │   ├── rotate.ts              # 旋转
│   │   └── skew.ts                # 倾斜
│   ├── font/
│   │   ├── opentype.ts            # opentype.js封装
│   │   ├── interpolation.ts       # 插值计算
│   │   └── pathConverter.ts       # 路径转换
│   ├── text/
│   │   ├── layout.ts              # 文本排版
│   │   └── kerning.ts             # 字偶间距
│   ├── io/
│   │   ├── svg.ts                 # SVG导出
│   │   ├── json.ts                # JSON导入导出
│   │   └── indexedDB.ts           # IndexedDB操作
│   └── math/
│       ├── vector.ts              # 向量运算
│       ├── geometry.ts            # 几何计算
│       └── path.ts                # 路径操作
├── types/
│   ├── glyph.ts                   # 字形相关类型
│   ├── font.ts                    # 字体相关类型
│   ├── canvas.ts                  # 画布相关类型
│   └── project.ts                 # 项目相关类型
├── data/
│   └── default-glyphs.ts          # 默认字形数据
├── styles/
│   ├── index.css                  # 全局样式
│   ├── theme.css                  # 主题变量
│   └── animations.css             # 动画定义
├── App.tsx                        # 根组件
├── main.tsx                       # 入口文件
└── vite-env.d.ts                  # Vite类型声明
```

## 3. 核心数据模型

### 3.1 字形数据模型

```typescript
// 锚点类型
type AnchorType = 'corner' | 'smooth' | 'symmetric' | 'asymmetric';

// 贝塞尔锚点
interface BezierAnchor {
  id: string;
  x: number;           // em坐标
  y: number;
  type: AnchorType;
  handleIn?: { x: number; y: number };   // 入方向控制柄
  handleOut?: { x: number; y: number };  // 出方向控制柄
}

// 轮廓路径
interface Contour {
  id: string;
  anchors: BezierAnchor[];
  closed: boolean;
  direction: 'clockwise' | 'counterclockwise';
}

// 字形
interface Glyph {
  id: string;
  unicode: number;
  name: string;
  contours: Contour[];
  width: number;        // 字形宽度（em单位）
  leftSideBearing: number;
  rightSideBearing: number;
  layerId: string;
  visible: boolean;
  locked: boolean;
}

// 图层
interface Layer {
  id: string;
  name: string;
  type: 'outline' | 'guide' | 'background';
  visible: boolean;
  locked: boolean;
  opacity: number;
  order: number;
}

// 参考线
interface GuideLine {
  id: string;
  type: 'horizontal' | 'vertical';
  position: number;     // y坐标（水平）或x坐标（垂直）
  name: string;
  color: string;
  locked: boolean;
}

// 项目
interface Project {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  emUnits: number;      // em方块单位，通常1000
  ascender: number;     // 上升线
  descender: number;    // 下降线
  xHeight: number;      // x高度
  capHeight: number;    // 大写高度
  glyphs: Glyph[];
  layers: Layer[];
  guides: GuideLine[];
  loadedFonts: LoadedFont[];
  kerningPairs: KerningPair[];
  variableAxes: VariableAxis[];
}

// 可变字体轴
interface VariableAxis {
  tag: string;          // 轴标签，如'wght', 'wdth'
  name: string;
  min: number;
  max: number;
  default: number;
  current: number;
}

// 已加载字体
interface LoadedFont {
  id: string;
  name: string;
  fileName: string;
  data: ArrayBuffer;
  axes: VariableAxis[];
  instances: NamedInstance[];
  glyphCount: number;
}

// 命名实例
interface NamedInstance {
  name: string;
  coordinates: Record<string, number>;
}

// 字偶对
interface KerningPair {
  first: number;        // 第一个字形Unicode
  second: number;       // 第二个字形Unicode
  value: number;        // 字偶间距值（em单位）
}
```

## 4. 核心算法说明

### 4.1 贝塞尔曲线渲染

```typescript
// 自适应细分算法
function adaptiveSubdivide(
  p0: Point, p1: Point, p2: Point, p3: Point,
  tolerance: number, depth: number = 0
): Point[] {
  // 计算曲线中点
  const mid = { x: (p0.x + 3*p1.x + 3*p2.x + p3.x) / 8,
                y: (p0.y + 3*p1.y + 3*p2.y + p3.y) / 8 };
  
  // 计算直线中点
  const lineMid = { x: (p0.x + p3.x) / 2, y: (p0.y + p3.y) / 2 };
  
  // 计算距离
  const distance = Math.hypot(mid.x - lineMid.x, mid.y - lineMid.y);
  
  if (distance < tolerance || depth > 10) {
    return [p0, p3];
  }
  
  // 递归细分
  const [q0, q1, q2, q3, q4] = deCasteljau(p0, p1, p2, p3, 0.5);
  const left = adaptiveSubdivide(q0, q1, q2, q3, tolerance, depth + 1);
  const right = adaptiveSubdivide(q3, q4, p2, p3, tolerance, depth + 1);
  
  return [...left.slice(0, -1), ...right];
}

// De Casteljau算法
function deCasteljau(p0: Point, p1: Point, p2: Point, p3: Point, t: number) {
  const q0 = { x: p0.x + t*(p1.x-p0.x), y: p0.y + t*(p1.y-p0.y) };
  const q1 = { x: p1.x + t*(p2.x-p1.x), y: p1.y + t*(p2.y-p1.y) };
  const q2 = { x: p2.x + t*(p3.x-p2.x), y: p2.y + t*(p3.y-p2.y) };
  const q3 = { x: q0.x + t*(q1.x-q0.x), y: q0.y + t*(q1.y-q0.y) };
  const q4 = { x: q1.x + t*(q2.x-q1.x), y: q1.y + t*(q2.y-q1.y) };
  const q5 = { x: q3.x + t*(q4.x-q3.x), y: q3.y + t*(q4.y-q3.y) };
  return [q0, q1, q2, q3, q4, q5];
}
```

### 4.2 轮廓方向检测

```typescript
function getContourDirection(anchors: BezierAnchor[]): 'clockwise' | 'counterclockwise' {
  // 使用Shoelace公式计算有符号面积
  let area = 0;
  const n = anchors.length;
  
  for (let i = 0; i < n; i++) {
    const p1 = anchors[i];
    const p2 = anchors[(i + 1) % n];
    area += p1.x * p2.y - p2.x * p1.y;
  }
  
  // 注意：字体坐标系y轴向上，所以正值为逆时针
  return area > 0 ? 'counterclockwise' : 'clockwise';
}
```

### 4.3 可变字体插值

```typescript
function interpolateGlyph(
  font: opentype.Font,
  coordinates: Record<string, number>,
  unicode: number
): BezierAnchor[][] {
  // 使用opentype.js的可变字体插值
  const glyph = font.glyphs.get(unicode);
  
  // 应用变化坐标
  const variations = Object.entries(coordinates).map(([tag, value]) => ({
    tag,
    value
  }));
  
  // 获取插值后的路径
  const path = glyph.getPath(0, 0, font.unitsPerEm, { variations });
  
  // 转换为贝塞尔锚点格式
  return convertPathToAnchors(path);
}
```

## 5. 性能优化策略

| 优化点 | 实现方案 | 预期收益 |
|--------|----------|----------|
| 贝塞尔曲线渲染 | 根据缩放级别动态调整细分精度，远距离减少细分段数 | 渲染性能提升3-5倍 |
| 可变轴滑块更新 | requestAnimationFrame节流，合并多次更新为一次渲染 | 避免UI卡顿，保持60fps |
| 长文本渲染 | 离屏Canvas预渲染，基于字号/轴参数缓存渲染结果 | 长文本排版速度提升10倍以上 |
| 字形数据 | 懒加载未选中字形的轮廓数据，虚拟滚动列表 | 减少内存占用，提升列表滚动流畅度 |
| 画布重绘 | 脏区域检测，只重绘变化区域而非整个画布 | 大画布编辑性能显著提升 |
| 内存管理 | 定期清理离屏Canvas缓存，及时释放大型ArrayBuffer | 避免内存泄漏 |
