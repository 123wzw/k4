## 1. 架构设计

```mermaid
graph TD
    subgraph "前端应用层"
        A["React UI 组件"] --> B["Markdown 编辑器 (CodeMirror)"]
        A --> C["实时预览 (ReactMarkdown)"]
        A --> D["协作面板"]
    end
    
    subgraph "数据同步层"
        E["Yjs CRDT 文档"] --> F["Yjs Text 类型"]
        E --> G["Yjs Awareness (用户状态)"]
    end
    
    subgraph "P2P 网络层"
        H["y-webrtc Provider"] --> I["WebRTC 数据通道"]
        H --> J["信令服务器 (公共)"]
    end
    
    subgraph "本地持久化层"
        K["y-indexeddb Provider"] --> L["IndexedDB (文档)"]
        M["Service Worker"] --> N["Cache API (静态资源)"]
        O["图片存储"] --> P["IndexedDB/Cache (图片)"]
    end
    
    B <--> E
    G <--> D
    E <--> H
    E <--> K
    M -.-> |拦截请求| A
    C -.-> |缓存图片| O
```

## 2. 技术描述

- **前端框架**: React@18 + TypeScript + Vite@5
- **样式方案**: TailwindCSS@3 + PostCSS
- **CRDT 实现**: yjs@13 + y-webrtc + y-indexeddb + y-codemirror.next
- **编辑器**: @codemirror/state + @codemirror/view + @codemirror/lang-markdown
- **Markdown 渲染**: react-markdown + remark-gfm + rehype-highlight
- **离线能力**: Service Worker (vite-plugin-pwa) + Cache API + IndexedDB
- **构建工具**: Vite@5 插件系统

## 3. 核心依赖说明

| 依赖包 | 用途 |
|--------|------|
| `yjs` | CRDT 核心库，实现无冲突数据同步 |
| `y-webrtc` | WebRTC 点对点同步 Provider |
| `y-indexeddb` | IndexedDB 本地持久化 Provider |
| `y-codemirror.next` | CodeMirror 6 与 Yjs 绑定 |
| `@codemirror/*` | 代码编辑器组件 |
| `react-markdown` | Markdown 渲染组件 |
| `remark-gfm` | GitHub Flavored Markdown 支持 |
| `vite-plugin-pwa` | Service Worker 和 PWA 支持 |
| `idb` | IndexedDB 包装库，用于图片存储 |
| `uuid` | 生成唯一房间 ID |

## 4. 项目目录结构

```
src/
├── components/
│   ├── Editor/              # Markdown 编辑器组件
│   │   ├── CodeMirror.tsx   # CodeMirror 绑定 Yjs
│   │   └── Toolbar.tsx      # 编辑工具栏
│   ├── Preview/             # 实时预览组件
│   │   └── MarkdownPreview.tsx
│   ├── Collaboration/       # 协作相关组件
│   │   ├── Sidebar.tsx      # 协作侧边栏
│   │   ├── UserList.tsx     # 在线用户列表
│   │   └── RoomControl.tsx  # 房间管理
│   └── Status/              # 状态组件
│       ├── OfflineBadge.tsx # 离线状态指示
│       └── ConnectionStatus.tsx
├── hooks/
│   ├── useYjs.ts            # Yjs 实例 Hook
│   ├── useWebRTC.ts         # WebRTC 连接 Hook
│   └── useOffline.ts        # 离线状态 Hook
├── store/
│   ├── yjs.ts               # Yjs 文档配置
│   └── imageCache.ts        # 图片缓存逻辑
├── sw/
│   └── sw.ts                # Service Worker 逻辑
├── types/
│   └── index.ts             # TypeScript 类型定义
├── App.tsx                  # 主应用组件
├── main.tsx                 # 入口文件
└── index.css                # 全局样式
```

## 5. 关键数据流

### 5.1 文档编辑流程
1. 用户在 CodeMirror 中输入
2. CodeMirror 变更通过 y-codemirror 同步到 Yjs Text
3. Yjs 自动计算操作转换 (OT)
4. y-indexeddb 异步持久化到 IndexedDB
5. y-webrtc 通过 WebRTC 数据通道广播给所有对等端
6. 远程对等端接收操作并自动合并到本地文档

### 5.2 图片缓存流程
1. 用户粘贴或插入图片 URL
2. Service Worker 拦截图片请求
3. 检查 Cache Storage 是否已缓存
4. 未缓存则网络获取并存入 Cache
5. 离线时直接从 Cache 返回
6. 支持 base64 图片存入 IndexedDB

## 6. 数据模型

### 6.1 Yjs 文档结构
```typescript
interface YDoc {
  text: Y.Text;           // Markdown 文本内容
  meta: Y.Map<{           // 文档元数据
    title: string;
    createdAt: number;
    updatedAt: number;
  }>;
  awareness: Awareness;   // 用户感知信息
}
```

### 6.2 用户感知状态
```typescript
interface AwarenessState {
  user: {
    id: string;
    name: string;
    color: string;
    cursor?: {
      anchor: Position;
      head: Position;
    };
  };
}
```

### 6.3 图片缓存索引
```typescript
interface CachedImage {
  url: string;
  blobUrl: string;
  size: number;
  cachedAt: number;
  etag?: string;
}
```

## 7. Service Worker 策略

### 7.1 缓存策略
- **静态资源 (JS/CSS/HTML)**: CacheFirst，构建时预缓存
- **API 请求**: NetworkFirst，失败时回退到缓存
- **图片资源**: StaleWhileRevalidate，优先使用缓存，后台更新
- **字体文件**: CacheFirst，长期缓存

### 7.2 路由配置
- `/edit/*`: 编辑器页面，需要完整离线支持
- `/preview/*`: 预览页面，缓存渲染结果
- `/api/*`: 网络优先，失败时显示离线提示
- `/assets/*`: 静态资源，永久缓存

## 8. 安全性考虑

1. WebRTC 连接仅在同源房间内建立
2. Service Worker 仅缓存白名单域名资源
3. 图片缓存做大小限制 (单张 5MB，总共 100MB)
4. 定期清理过期缓存资源
5. 不存储任何敏感信息到本地
