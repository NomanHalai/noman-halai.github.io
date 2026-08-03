(globalThis["TURBOPACK"] || (globalThis["TURBOPACK"] = [])).push([typeof document === "object" ? document.currentScript : undefined,
"[turbopack]/browser/dev/hmr-client/hmr-client.ts [client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

/// <reference path="../../../shared/runtime/runtime-types.d.ts" />
/// <reference path="../../../shared/runtime/dev-globals.d.ts" />
/// <reference path="../../../shared/runtime/dev-protocol.d.ts" />
/// <reference path="../../../shared/runtime/dev-extensions.ts" />
__turbopack_context__.s([
    "connect",
    ()=>connect,
    "setHooks",
    ()=>setHooks,
    "subscribeToUpdate",
    ()=>subscribeToUpdate
]);
function connect({ addMessageListener, sendMessage, onUpdateError = console.error }) {
    addMessageListener((msg)=>{
        switch(msg.type){
            case 'turbopack-connected':
                handleSocketConnected(sendMessage);
                break;
            default:
                try {
                    if (Array.isArray(msg.data)) {
                        for(let i = 0; i < msg.data.length; i++){
                            handleSocketMessage(msg.data[i]);
                        }
                    } else {
                        handleSocketMessage(msg.data);
                    }
                    applyAggregatedUpdates();
                } catch (e) {
                    console.warn('[Fast Refresh] performing full reload\n\n' + "Fast Refresh will perform a full reload when you edit a file that's imported by modules outside of the React rendering tree.\n" + 'You might have a file which exports a React component but also exports a value that is imported by a non-React component file.\n' + 'Consider migrating the non-React component export to a separate file and importing it into both files.\n\n' + 'It is also possible the parent component of the component you edited is a class component, which disables Fast Refresh.\n' + 'Fast Refresh requires at least one parent function component in your React tree.');
                    onUpdateError(e);
                    location.reload();
                }
                break;
        }
    });
    const queued = globalThis.TURBOPACK_CHUNK_UPDATE_LISTENERS;
    if (queued != null && !Array.isArray(queued)) {
        throw new Error('A separate HMR handler was already registered');
    }
    globalThis.TURBOPACK_CHUNK_UPDATE_LISTENERS = {
        push: ([chunkPath, callback])=>{
            subscribeToChunkUpdate(chunkPath, sendMessage, callback);
        }
    };
    if (Array.isArray(queued)) {
        for (const [chunkPath, callback] of queued){
            subscribeToChunkUpdate(chunkPath, sendMessage, callback);
        }
    }
}
const updateCallbackSets = new Map();
function sendJSON(sendMessage, message) {
    sendMessage(JSON.stringify(message));
}
function resourceKey(resource) {
    return JSON.stringify({
        path: resource.path,
        headers: resource.headers || null
    });
}
function subscribeToUpdates(sendMessage, resource) {
    sendJSON(sendMessage, {
        type: 'turbopack-subscribe',
        ...resource
    });
    return ()=>{
        sendJSON(sendMessage, {
            type: 'turbopack-unsubscribe',
            ...resource
        });
    };
}
function handleSocketConnected(sendMessage) {
    for (const key of updateCallbackSets.keys()){
        subscribeToUpdates(sendMessage, JSON.parse(key));
    }
}
// we aggregate all pending updates until the issues are resolved
const chunkListsWithPendingUpdates = new Map();
function aggregateUpdates(msg) {
    const key = resourceKey(msg.resource);
    let aggregated = chunkListsWithPendingUpdates.get(key);
    if (aggregated) {
        aggregated.instruction = mergeChunkListUpdates(aggregated.instruction, msg.instruction);
    } else {
        chunkListsWithPendingUpdates.set(key, msg);
    }
}
function applyAggregatedUpdates() {
    if (chunkListsWithPendingUpdates.size === 0) return;
    hooks.beforeRefresh();
    for (const msg of chunkListsWithPendingUpdates.values()){
        triggerUpdate(msg);
    }
    chunkListsWithPendingUpdates.clear();
    finalizeUpdate();
}
function mergeChunkListUpdates(updateA, updateB) {
    let chunks;
    if (updateA.chunks != null) {
        if (updateB.chunks == null) {
            chunks = updateA.chunks;
        } else {
            chunks = mergeChunkListChunks(updateA.chunks, updateB.chunks);
        }
    } else if (updateB.chunks != null) {
        chunks = updateB.chunks;
    }
    let merged;
    if (updateA.merged != null) {
        if (updateB.merged == null) {
            merged = updateA.merged;
        } else {
            // Since `merged` is an array of updates, we need to merge them all into
            // one, consistent update.
            // Since there can only be `EcmascriptMergeUpdates` in the array, there is
            // no need to key on the `type` field.
            let update = updateA.merged[0];
            for(let i = 1; i < updateA.merged.length; i++){
                update = mergeChunkListEcmascriptMergedUpdates(update, updateA.merged[i]);
            }
            for(let i = 0; i < updateB.merged.length; i++){
                update = mergeChunkListEcmascriptMergedUpdates(update, updateB.merged[i]);
            }
            merged = [
                update
            ];
        }
    } else if (updateB.merged != null) {
        merged = updateB.merged;
    }
    return {
        type: 'ChunkListUpdate',
        chunks,
        merged
    };
}
function mergeChunkListChunks(chunksA, chunksB) {
    const chunks = {};
    for (const [chunkPath, chunkUpdateA] of Object.entries(chunksA)){
        const chunkUpdateB = chunksB[chunkPath];
        if (chunkUpdateB != null) {
            const mergedUpdate = mergeChunkUpdates(chunkUpdateA, chunkUpdateB);
            if (mergedUpdate != null) {
                chunks[chunkPath] = mergedUpdate;
            }
        } else {
            chunks[chunkPath] = chunkUpdateA;
        }
    }
    for (const [chunkPath, chunkUpdateB] of Object.entries(chunksB)){
        if (chunks[chunkPath] == null) {
            chunks[chunkPath] = chunkUpdateB;
        }
    }
    return chunks;
}
function mergeChunkUpdates(updateA, updateB) {
    if (updateA.type === 'added' && updateB.type === 'deleted' || updateA.type === 'deleted' && updateB.type === 'added') {
        return undefined;
    }
    if (updateB.type === 'total') {
        // A total update replaces the entire chunk, so it supersedes any prior update.
        return updateB;
    }
    if (updateA.type === 'partial') {
        invariant(updateA.instruction, 'Partial updates are unsupported');
    }
    if (updateB.type === 'partial') {
        invariant(updateB.instruction, 'Partial updates are unsupported');
    }
    return undefined;
}
function mergeChunkListEcmascriptMergedUpdates(mergedA, mergedB) {
    const entries = mergeEcmascriptChunkEntries(mergedA.entries, mergedB.entries);
    const chunks = mergeEcmascriptChunksUpdates(mergedA.chunks, mergedB.chunks);
    return {
        type: 'EcmascriptMergedUpdate',
        entries,
        chunks
    };
}
function mergeEcmascriptChunkEntries(entriesA, entriesB) {
    return {
        ...entriesA,
        ...entriesB
    };
}
function mergeEcmascriptChunksUpdates(chunksA, chunksB) {
    if (chunksA == null) {
        return chunksB;
    }
    if (chunksB == null) {
        return chunksA;
    }
    const chunks = {};
    for (const [chunkPath, chunkUpdateA] of Object.entries(chunksA)){
        const chunkUpdateB = chunksB[chunkPath];
        if (chunkUpdateB != null) {
            const mergedUpdate = mergeEcmascriptChunkUpdates(chunkUpdateA, chunkUpdateB);
            if (mergedUpdate != null) {
                chunks[chunkPath] = mergedUpdate;
            }
        } else {
            chunks[chunkPath] = chunkUpdateA;
        }
    }
    for (const [chunkPath, chunkUpdateB] of Object.entries(chunksB)){
        if (chunks[chunkPath] == null) {
            chunks[chunkPath] = chunkUpdateB;
        }
    }
    if (Object.keys(chunks).length === 0) {
        return undefined;
    }
    return chunks;
}
function mergeEcmascriptChunkUpdates(updateA, updateB) {
    if (updateA.type === 'added' && updateB.type === 'deleted') {
        // These two completely cancel each other out.
        return undefined;
    }
    if (updateA.type === 'deleted' && updateB.type === 'added') {
        const added = [];
        const deleted = [];
        const deletedModules = new Set(updateA.modules ?? []);
        const addedModules = new Set(updateB.modules ?? []);
        for (const moduleId of addedModules){
            if (!deletedModules.has(moduleId)) {
                added.push(moduleId);
            }
        }
        for (const moduleId of deletedModules){
            if (!addedModules.has(moduleId)) {
                deleted.push(moduleId);
            }
        }
        if (added.length === 0 && deleted.length === 0) {
            return undefined;
        }
        return {
            type: 'partial',
            added,
            deleted
        };
    }
    if (updateA.type === 'partial' && updateB.type === 'partial') {
        const added = new Set([
            ...updateA.added ?? [],
            ...updateB.added ?? []
        ]);
        const deleted = new Set([
            ...updateA.deleted ?? [],
            ...updateB.deleted ?? []
        ]);
        if (updateB.added != null) {
            for (const moduleId of updateB.added){
                deleted.delete(moduleId);
            }
        }
        if (updateB.deleted != null) {
            for (const moduleId of updateB.deleted){
                added.delete(moduleId);
            }
        }
        return {
            type: 'partial',
            added: [
                ...added
            ],
            deleted: [
                ...deleted
            ]
        };
    }
    if (updateA.type === 'added' && updateB.type === 'partial') {
        const modules = new Set([
            ...updateA.modules ?? [],
            ...updateB.added ?? []
        ]);
        for (const moduleId of updateB.deleted ?? []){
            modules.delete(moduleId);
        }
        return {
            type: 'added',
            modules: [
                ...modules
            ]
        };
    }
    if (updateA.type === 'partial' && updateB.type === 'deleted') {
        // We could eagerly return `updateB` here, but this would potentially be
        // incorrect if `updateA` has added modules.
        const modules = new Set(updateB.modules ?? []);
        if (updateA.added != null) {
            for (const moduleId of updateA.added){
                modules.delete(moduleId);
            }
        }
        return {
            type: 'deleted',
            modules: [
                ...modules
            ]
        };
    }
    // Any other update combination is invalid.
    return undefined;
}
function invariant(_, message) {
    throw new Error(`Invariant: ${message}`);
}
const CRITICAL = [
    'bug',
    'error',
    'fatal'
];
function compareByList(list, a, b) {
    const aI = list.indexOf(a) + 1 || list.length;
    const bI = list.indexOf(b) + 1 || list.length;
    return aI - bI;
}
const chunksWithIssues = new Map();
function emitIssues() {
    const issues = [];
    const deduplicationSet = new Set();
    for (const [_, chunkIssues] of chunksWithIssues){
        for (const chunkIssue of chunkIssues){
            if (deduplicationSet.has(chunkIssue.formatted)) continue;
            issues.push(chunkIssue);
            deduplicationSet.add(chunkIssue.formatted);
        }
    }
    sortIssues(issues);
    hooks.issues(issues);
}
function handleIssues(msg) {
    const key = resourceKey(msg.resource);
    let hasCriticalIssues = false;
    for (const issue of msg.issues){
        if (CRITICAL.includes(issue.severity)) {
            hasCriticalIssues = true;
        }
    }
    if (msg.issues.length > 0) {
        chunksWithIssues.set(key, msg.issues);
    } else if (chunksWithIssues.has(key)) {
        chunksWithIssues.delete(key);
    }
    emitIssues();
    return hasCriticalIssues;
}
const SEVERITY_ORDER = [
    'bug',
    'fatal',
    'error',
    'warning',
    'info',
    'log'
];
const CATEGORY_ORDER = [
    'parse',
    'resolve',
    'code generation',
    'rendering',
    'typescript',
    'other'
];
function sortIssues(issues) {
    issues.sort((a, b)=>{
        const first = compareByList(SEVERITY_ORDER, a.severity, b.severity);
        if (first !== 0) return first;
        return compareByList(CATEGORY_ORDER, a.category, b.category);
    });
}
const hooks = {
    beforeRefresh: ()=>{},
    refresh: ()=>{},
    buildOk: ()=>{},
    issues: (_issues)=>{}
};
function setHooks(newHooks) {
    Object.assign(hooks, newHooks);
}
function handleSocketMessage(msg) {
    sortIssues(msg.issues);
    handleIssues(msg);
    switch(msg.type){
        case 'issues':
            break;
        case 'partial':
            // aggregate updates
            aggregateUpdates(msg);
            break;
        default:
            // run single update
            const runHooks = chunkListsWithPendingUpdates.size === 0;
            if (runHooks) hooks.beforeRefresh();
            triggerUpdate(msg);
            if (runHooks) finalizeUpdate();
            break;
    }
}
function finalizeUpdate() {
    hooks.refresh();
    hooks.buildOk();
    // This is used by the Next.js integration test suite to notify it when HMR
    // updates have been completed.
    // TODO: Only run this in test environments (gate by `process.env.__NEXT_TEST_MODE`)
    if (globalThis.__NEXT_HMR_CB) {
        globalThis.__NEXT_HMR_CB();
        globalThis.__NEXT_HMR_CB = null;
    }
}
function subscribeToChunkUpdate(chunkListPath, sendMessage, callback) {
    return subscribeToUpdate({
        path: chunkListPath
    }, sendMessage, callback);
}
function subscribeToUpdate(resource, sendMessage, callback) {
    const key = resourceKey(resource);
    let callbackSet;
    const existingCallbackSet = updateCallbackSets.get(key);
    if (!existingCallbackSet) {
        callbackSet = {
            callbacks: new Set([
                callback
            ]),
            unsubscribe: subscribeToUpdates(sendMessage, resource)
        };
        updateCallbackSets.set(key, callbackSet);
    } else {
        existingCallbackSet.callbacks.add(callback);
        callbackSet = existingCallbackSet;
    }
    return ()=>{
        callbackSet.callbacks.delete(callback);
        if (callbackSet.callbacks.size === 0) {
            callbackSet.unsubscribe();
            updateCallbackSets.delete(key);
        }
    };
}
function triggerUpdate(msg) {
    const key = resourceKey(msg.resource);
    const callbackSet = updateCallbackSets.get(key);
    if (!callbackSet) {
        return;
    }
    for (const callback of callbackSet.callbacks){
        callback(msg);
    }
    if (msg.type === 'notFound') {
        // This indicates that the resource which we subscribed to either does not exist or
        // has been deleted. In either case, we should clear all update callbacks, so if a
        // new subscription is created for the same resource, it will send a new "subscribe"
        // message to the server.
        // No need to send an "unsubscribe" message to the server, it will have already
        // dropped the update stream before sending the "notFound" message.
        updateCallbackSets.delete(key);
    }
}
}),
"[project]/Documents/NomanHalai-Portfolio/components/Navbar.module.css [client] (css module)", ((__turbopack_context__) => {

__turbopack_context__.v({
  "links": "Navbar-module__VnBzpG__links",
  "nav": "Navbar-module__VnBzpG__nav",
});
}),
"[project]/Documents/NomanHalai-Portfolio/components/Navbar.js [client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "default",
    ()=>Navbar
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/Documents/NomanHalai-Portfolio/node_modules/react/jsx-dev-runtime.js [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Navbar$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__ = __turbopack_context__.i("[project]/Documents/NomanHalai-Portfolio/components/Navbar.module.css [client] (css module)");
;
;
function Navbar() {
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("nav", {
        className: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Navbar$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__["default"].nav,
        children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("ul", {
            className: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Navbar$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__["default"].links,
            children: [
                /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("li", {
                    children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("a", {
                        href: "#experience",
                        children: "Experience"
                    }, void 0, false, {
                        fileName: "[project]/Documents/NomanHalai-Portfolio/components/Navbar.js",
                        lineNumber: 7,
                        columnNumber: 13
                    }, this)
                }, void 0, false, {
                    fileName: "[project]/Documents/NomanHalai-Portfolio/components/Navbar.js",
                    lineNumber: 7,
                    columnNumber: 9
                }, this),
                /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("li", {
                    children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("a", {
                        href: "#projects",
                        children: "Projects"
                    }, void 0, false, {
                        fileName: "[project]/Documents/NomanHalai-Portfolio/components/Navbar.js",
                        lineNumber: 8,
                        columnNumber: 13
                    }, this)
                }, void 0, false, {
                    fileName: "[project]/Documents/NomanHalai-Portfolio/components/Navbar.js",
                    lineNumber: 8,
                    columnNumber: 9
                }, this),
                /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("li", {
                    children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("a", {
                        href: "#skills",
                        children: "Skills"
                    }, void 0, false, {
                        fileName: "[project]/Documents/NomanHalai-Portfolio/components/Navbar.js",
                        lineNumber: 9,
                        columnNumber: 13
                    }, this)
                }, void 0, false, {
                    fileName: "[project]/Documents/NomanHalai-Portfolio/components/Navbar.js",
                    lineNumber: 9,
                    columnNumber: 9
                }, this),
                /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("li", {
                    children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("a", {
                        href: "#contact",
                        children: "Contact"
                    }, void 0, false, {
                        fileName: "[project]/Documents/NomanHalai-Portfolio/components/Navbar.js",
                        lineNumber: 10,
                        columnNumber: 13
                    }, this)
                }, void 0, false, {
                    fileName: "[project]/Documents/NomanHalai-Portfolio/components/Navbar.js",
                    lineNumber: 10,
                    columnNumber: 9
                }, this)
            ]
        }, void 0, true, {
            fileName: "[project]/Documents/NomanHalai-Portfolio/components/Navbar.js",
            lineNumber: 6,
            columnNumber: 7
        }, this)
    }, void 0, false, {
        fileName: "[project]/Documents/NomanHalai-Portfolio/components/Navbar.js",
        lineNumber: 5,
        columnNumber: 5
    }, this);
}
_c = Navbar;
var _c;
__turbopack_context__.k.register(_c, "Navbar");
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/Documents/NomanHalai-Portfolio/components/Hero.module.css [client] (css module)", ((__turbopack_context__) => {

__turbopack_context__.v({
  "ctas": "Hero-module__Uc0JaG__ctas",
  "desc": "Hero-module__Uc0JaG__desc",
  "hero": "Hero-module__Uc0JaG__hero",
  "name": "Hero-module__Uc0JaG__name",
  "profileContainer": "Hero-module__Uc0JaG__profileContainer",
  "profilePhoto": "Hero-module__Uc0JaG__profilePhoto",
  "title": "Hero-module__Uc0JaG__title",
});
}),
"[project]/Documents/NomanHalai-Portfolio/components/Hero.js [client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "default",
    ()=>Hero
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/Documents/NomanHalai-Portfolio/node_modules/react/jsx-dev-runtime.js [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Hero$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__ = __turbopack_context__.i("[project]/Documents/NomanHalai-Portfolio/components/Hero.module.css [client] (css module)");
;
;
function Hero({ data }) {
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("header", {
        className: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Hero$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__["default"].hero,
        children: [
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                className: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Hero$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__["default"].profileContainer,
                children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("img", {
                    src: "/profile.jpg",
                    alt: data.name,
                    className: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Hero$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__["default"].profilePhoto
                }, void 0, false, {
                    fileName: "[project]/Documents/NomanHalai-Portfolio/components/Hero.js",
                    lineNumber: 7,
                    columnNumber: 9
                }, this)
            }, void 0, false, {
                fileName: "[project]/Documents/NomanHalai-Portfolio/components/Hero.js",
                lineNumber: 6,
                columnNumber: 7
            }, this),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("h1", {
                className: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Hero$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__["default"].name,
                children: data.name
            }, void 0, false, {
                fileName: "[project]/Documents/NomanHalai-Portfolio/components/Hero.js",
                lineNumber: 9,
                columnNumber: 7
            }, this),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("h2", {
                className: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Hero$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__["default"].title,
                children: data.title
            }, void 0, false, {
                fileName: "[project]/Documents/NomanHalai-Portfolio/components/Hero.js",
                lineNumber: 12,
                columnNumber: 7
            }, this),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
                className: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Hero$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__["default"].desc,
                children: data.about
            }, void 0, false, {
                fileName: "[project]/Documents/NomanHalai-Portfolio/components/Hero.js",
                lineNumber: 15,
                columnNumber: 7
            }, this)
        ]
    }, void 0, true, {
        fileName: "[project]/Documents/NomanHalai-Portfolio/components/Hero.js",
        lineNumber: 5,
        columnNumber: 5
    }, this);
}
_c = Hero;
var _c;
__turbopack_context__.k.register(_c, "Hero");
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/Documents/NomanHalai-Portfolio/components/Stats.module.css [client] (css module)", ((__turbopack_context__) => {

__turbopack_context__.v({
  "grid": "Stats-module__Uj5gwG__grid",
  "item": "Stats-module__Uj5gwG__item",
  "label": "Stats-module__Uj5gwG__label",
  "num": "Stats-module__Uj5gwG__num",
  "section": "Stats-module__Uj5gwG__section",
});
}),
"[project]/Documents/NomanHalai-Portfolio/components/Stats.js [client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "default",
    ()=>Stats
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/Documents/NomanHalai-Portfolio/node_modules/react/jsx-dev-runtime.js [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Stats$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__ = __turbopack_context__.i("[project]/Documents/NomanHalai-Portfolio/components/Stats.module.css [client] (css module)");
;
;
function Stats({ stats }) {
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("section", {
        className: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Stats$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__["default"].section,
        children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
            className: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Stats$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__["default"].grid,
            children: stats.map((s, i)=>/*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                    className: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Stats$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__["default"].item,
                    children: [
                        /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                            className: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Stats$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__["default"].num,
                            children: s.num
                        }, void 0, false, {
                            fileName: "[project]/Documents/NomanHalai-Portfolio/components/Stats.js",
                            lineNumber: 9,
                            columnNumber: 13
                        }, this),
                        /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                            className: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Stats$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__["default"].label,
                            children: s.label
                        }, void 0, false, {
                            fileName: "[project]/Documents/NomanHalai-Portfolio/components/Stats.js",
                            lineNumber: 10,
                            columnNumber: 13
                        }, this)
                    ]
                }, i, true, {
                    fileName: "[project]/Documents/NomanHalai-Portfolio/components/Stats.js",
                    lineNumber: 8,
                    columnNumber: 11
                }, this))
        }, void 0, false, {
            fileName: "[project]/Documents/NomanHalai-Portfolio/components/Stats.js",
            lineNumber: 6,
            columnNumber: 7
        }, this)
    }, void 0, false, {
        fileName: "[project]/Documents/NomanHalai-Portfolio/components/Stats.js",
        lineNumber: 5,
        columnNumber: 5
    }, this);
}
_c = Stats;
var _c;
__turbopack_context__.k.register(_c, "Stats");
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/Documents/NomanHalai-Portfolio/components/Skills.module.css [client] (css module)", ((__turbopack_context__) => {

__turbopack_context__.v({
  "amber": "Skills-module__AgXQ5W__amber",
  "amberTag": "Skills-module__AgXQ5W__amberTag",
  "blue": "Skills-module__AgXQ5W__blue",
  "blueTag": "Skills-module__AgXQ5W__blueTag",
  "card": "Skills-module__AgXQ5W__card",
  "cardHeader": "Skills-module__AgXQ5W__cardHeader",
  "cardTitle": "Skills-module__AgXQ5W__cardTitle",
  "coral": "Skills-module__AgXQ5W__coral",
  "coralTag": "Skills-module__AgXQ5W__coralTag",
  "green": "Skills-module__AgXQ5W__green",
  "greenTag": "Skills-module__AgXQ5W__greenTag",
  "grid": "Skills-module__AgXQ5W__grid",
  "icon": "Skills-module__AgXQ5W__icon",
  "purple": "Skills-module__AgXQ5W__purple",
  "purpleTag": "Skills-module__AgXQ5W__purpleTag",
  "section": "Skills-module__AgXQ5W__section",
  "tag": "Skills-module__AgXQ5W__tag",
  "tags": "Skills-module__AgXQ5W__tags",
  "title": "Skills-module__AgXQ5W__title",
});
}),
"[project]/Documents/NomanHalai-Portfolio/components/Skills.js [client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "default",
    ()=>Skills
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/Documents/NomanHalai-Portfolio/node_modules/react/jsx-dev-runtime.js [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Skills$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__ = __turbopack_context__.i("[project]/Documents/NomanHalai-Portfolio/components/Skills.module.css [client] (css module)");
;
;
function Skills({ skills }) {
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("section", {
        id: "skills",
        className: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Skills$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__["default"].section,
        children: [
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("h3", {
                className: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Skills$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__["default"].title,
                children: "Skills"
            }, void 0, false, {
                fileName: "[project]/Documents/NomanHalai-Portfolio/components/Skills.js",
                lineNumber: 6,
                columnNumber: 7
            }, this),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                className: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Skills$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__["default"].grid,
                children: skills.map((skill, i)=>/*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                        className: `${__TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Skills$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__["default"].card} ${__TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Skills$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__["default"][skill.color]}`,
                        children: [
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                                className: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Skills$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__["default"].cardHeader,
                                children: [
                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("span", {
                                        className: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Skills$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__["default"].icon,
                                        children: skill.icon
                                    }, void 0, false, {
                                        fileName: "[project]/Documents/NomanHalai-Portfolio/components/Skills.js",
                                        lineNumber: 11,
                                        columnNumber: 15
                                    }, this),
                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("span", {
                                        className: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Skills$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__["default"].cardTitle,
                                        children: skill.title
                                    }, void 0, false, {
                                        fileName: "[project]/Documents/NomanHalai-Portfolio/components/Skills.js",
                                        lineNumber: 12,
                                        columnNumber: 15
                                    }, this)
                                ]
                            }, void 0, true, {
                                fileName: "[project]/Documents/NomanHalai-Portfolio/components/Skills.js",
                                lineNumber: 10,
                                columnNumber: 13
                            }, this),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                                className: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Skills$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__["default"].tags,
                                children: skill.tags.map((tag, j)=>/*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("span", {
                                        className: `${__TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Skills$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__["default"].tag} ${__TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Skills$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__["default"][skill.color + 'Tag']}`,
                                        children: tag
                                    }, j, false, {
                                        fileName: "[project]/Documents/NomanHalai-Portfolio/components/Skills.js",
                                        lineNumber: 16,
                                        columnNumber: 17
                                    }, this))
                            }, void 0, false, {
                                fileName: "[project]/Documents/NomanHalai-Portfolio/components/Skills.js",
                                lineNumber: 14,
                                columnNumber: 13
                            }, this)
                        ]
                    }, i, true, {
                        fileName: "[project]/Documents/NomanHalai-Portfolio/components/Skills.js",
                        lineNumber: 9,
                        columnNumber: 11
                    }, this))
            }, void 0, false, {
                fileName: "[project]/Documents/NomanHalai-Portfolio/components/Skills.js",
                lineNumber: 7,
                columnNumber: 7
            }, this)
        ]
    }, void 0, true, {
        fileName: "[project]/Documents/NomanHalai-Portfolio/components/Skills.js",
        lineNumber: 5,
        columnNumber: 5
    }, this);
}
_c = Skills;
var _c;
__turbopack_context__.k.register(_c, "Skills");
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/Documents/NomanHalai-Portfolio/components/Experience.module.css [client] (css module)", ((__turbopack_context__) => {

__turbopack_context__.v({
  "body": "Experience-module__Blz8Kq__body",
  "company": "Experience-module__Blz8Kq__company",
  "date": "Experience-module__Blz8Kq__date",
  "dot": "Experience-module__Blz8Kq__dot",
  "item": "Experience-module__Blz8Kq__item",
  "period": "Experience-module__Blz8Kq__period",
  "role": "Experience-module__Blz8Kq__role",
  "section": "Experience-module__Blz8Kq__section",
  "timeline": "Experience-module__Blz8Kq__timeline",
  "title": "Experience-module__Blz8Kq__title",
});
}),
"[project]/Documents/NomanHalai-Portfolio/components/Experience.js [client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "default",
    ()=>Experience
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/Documents/NomanHalai-Portfolio/node_modules/react/jsx-dev-runtime.js [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Experience$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__ = __turbopack_context__.i("[project]/Documents/NomanHalai-Portfolio/components/Experience.module.css [client] (css module)");
;
;
function Experience({ experience }) {
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("section", {
        id: "experience",
        className: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Experience$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__["default"].section,
        children: [
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("h3", {
                className: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Experience$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__["default"].title,
                children: "Experience"
            }, void 0, false, {
                fileName: "[project]/Documents/NomanHalai-Portfolio/components/Experience.js",
                lineNumber: 6,
                columnNumber: 7
            }, this),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                className: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Experience$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__["default"].timeline,
                children: experience.map((job, idx)=>/*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                        className: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Experience$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__["default"].item,
                        children: [
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                                className: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Experience$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__["default"].period,
                                children: job.period
                            }, void 0, false, {
                                fileName: "[project]/Documents/NomanHalai-Portfolio/components/Experience.js",
                                lineNumber: 10,
                                columnNumber: 13
                            }, this),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                                className: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Experience$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__["default"].content,
                                children: [
                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("h4", {
                                        className: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Experience$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__["default"].role,
                                        children: job.role
                                    }, void 0, false, {
                                        fileName: "[project]/Documents/NomanHalai-Portfolio/components/Experience.js",
                                        lineNumber: 12,
                                        columnNumber: 15
                                    }, this),
                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                                        className: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Experience$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__["default"].company,
                                        children: job.company
                                    }, void 0, false, {
                                        fileName: "[project]/Documents/NomanHalai-Portfolio/components/Experience.js",
                                        lineNumber: 13,
                                        columnNumber: 15
                                    }, this),
                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
                                        className: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Experience$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__["default"].desc,
                                        children: job.description
                                    }, void 0, false, {
                                        fileName: "[project]/Documents/NomanHalai-Portfolio/components/Experience.js",
                                        lineNumber: 14,
                                        columnNumber: 15
                                    }, this)
                                ]
                            }, void 0, true, {
                                fileName: "[project]/Documents/NomanHalai-Portfolio/components/Experience.js",
                                lineNumber: 11,
                                columnNumber: 13
                            }, this)
                        ]
                    }, idx, true, {
                        fileName: "[project]/Documents/NomanHalai-Portfolio/components/Experience.js",
                        lineNumber: 9,
                        columnNumber: 11
                    }, this))
            }, void 0, false, {
                fileName: "[project]/Documents/NomanHalai-Portfolio/components/Experience.js",
                lineNumber: 7,
                columnNumber: 7
            }, this)
        ]
    }, void 0, true, {
        fileName: "[project]/Documents/NomanHalai-Portfolio/components/Experience.js",
        lineNumber: 5,
        columnNumber: 5
    }, this);
}
_c = Experience;
var _c;
__turbopack_context__.k.register(_c, "Experience");
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/Documents/NomanHalai-Portfolio/components/Projects.module.css [client] (css module)", ((__turbopack_context__) => {

__turbopack_context__.v({
  "arrow": "Projects-module__HSyQCW__arrow",
  "card": "Projects-module__HSyQCW__card",
  "cardContent": "Projects-module__HSyQCW__cardContent",
  "desc": "Projects-module__HSyQCW__desc",
  "grid": "Projects-module__HSyQCW__grid",
  "name": "Projects-module__HSyQCW__name",
  "period": "Projects-module__HSyQCW__period",
  "role": "Projects-module__HSyQCW__role",
  "section": "Projects-module__HSyQCW__section",
  "tags": "Projects-module__HSyQCW__tags",
  "title": "Projects-module__HSyQCW__title",
});
}),
"[project]/Documents/NomanHalai-Portfolio/components/Projects.js [client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "default",
    ()=>Projects
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/Documents/NomanHalai-Portfolio/node_modules/react/jsx-dev-runtime.js [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Projects$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__ = __turbopack_context__.i("[project]/Documents/NomanHalai-Portfolio/components/Projects.module.css [client] (css module)");
;
;
function Projects({ projects }) {
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("section", {
        id: "projects",
        className: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Projects$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__["default"].section,
        children: [
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("h3", {
                className: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Projects$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__["default"].title,
                children: "Projects"
            }, void 0, false, {
                fileName: "[project]/Documents/NomanHalai-Portfolio/components/Projects.js",
                lineNumber: 6,
                columnNumber: 7
            }, this),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                className: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Projects$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__["default"].grid,
                children: projects.map((p, i)=>/*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("a", {
                        href: "#",
                        className: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Projects$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__["default"].card,
                        children: [
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                                className: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Projects$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__["default"].cardContent,
                                children: [
                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("h4", {
                                        className: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Projects$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__["default"].name,
                                        children: p.name
                                    }, void 0, false, {
                                        fileName: "[project]/Documents/NomanHalai-Portfolio/components/Projects.js",
                                        lineNumber: 11,
                                        columnNumber: 15
                                    }, this),
                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
                                        className: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Projects$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__["default"].desc,
                                        children: p.desc
                                    }, void 0, false, {
                                        fileName: "[project]/Documents/NomanHalai-Portfolio/components/Projects.js",
                                        lineNumber: 12,
                                        columnNumber: 15
                                    }, this),
                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                                        className: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Projects$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__["default"].tags,
                                        children: [
                                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("span", {
                                                className: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Projects$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__["default"].role,
                                                children: p.role
                                            }, void 0, false, {
                                                fileName: "[project]/Documents/NomanHalai-Portfolio/components/Projects.js",
                                                lineNumber: 14,
                                                columnNumber: 17
                                            }, this),
                                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("span", {
                                                className: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Projects$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__["default"].period,
                                                children: p.period
                                            }, void 0, false, {
                                                fileName: "[project]/Documents/NomanHalai-Portfolio/components/Projects.js",
                                                lineNumber: 15,
                                                columnNumber: 17
                                            }, this)
                                        ]
                                    }, void 0, true, {
                                        fileName: "[project]/Documents/NomanHalai-Portfolio/components/Projects.js",
                                        lineNumber: 13,
                                        columnNumber: 15
                                    }, this)
                                ]
                            }, void 0, true, {
                                fileName: "[project]/Documents/NomanHalai-Portfolio/components/Projects.js",
                                lineNumber: 10,
                                columnNumber: 13
                            }, this),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("svg", {
                                className: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Projects$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__["default"].arrow,
                                xmlns: "http://www.w3.org/2000/svg",
                                viewBox: "0 0 20 20",
                                fill: "currentColor",
                                children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("path", {
                                    fillRule: "evenodd",
                                    d: "M5.22 14.78a.75.75 0 001.06 0l7.22-7.22v5.69a.75.75 0 001.5 0v-7.5a.75.75 0 00-.75-.75h-7.5a.75.75 0 000 1.5h5.69l-7.22 7.22a.75.75 0 000 1.06z",
                                    clipRule: "evenodd"
                                }, void 0, false, {
                                    fileName: "[project]/Documents/NomanHalai-Portfolio/components/Projects.js",
                                    lineNumber: 19,
                                    columnNumber: 15
                                }, this)
                            }, void 0, false, {
                                fileName: "[project]/Documents/NomanHalai-Portfolio/components/Projects.js",
                                lineNumber: 18,
                                columnNumber: 13
                            }, this)
                        ]
                    }, i, true, {
                        fileName: "[project]/Documents/NomanHalai-Portfolio/components/Projects.js",
                        lineNumber: 9,
                        columnNumber: 11
                    }, this))
            }, void 0, false, {
                fileName: "[project]/Documents/NomanHalai-Portfolio/components/Projects.js",
                lineNumber: 7,
                columnNumber: 7
            }, this)
        ]
    }, void 0, true, {
        fileName: "[project]/Documents/NomanHalai-Portfolio/components/Projects.js",
        lineNumber: 5,
        columnNumber: 5
    }, this);
}
_c = Projects;
var _c;
__turbopack_context__.k.register(_c, "Projects");
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/Documents/NomanHalai-Portfolio/components/Contact.module.css [client] (css module)", ((__turbopack_context__) => {

__turbopack_context__.v({
  "email": "Contact-module___LqK7G__email",
  "links": "Contact-module___LqK7G__links",
  "section": "Contact-module___LqK7G__section",
  "sub": "Contact-module___LqK7G__sub",
  "title": "Contact-module___LqK7G__title",
});
}),
"[project]/Documents/NomanHalai-Portfolio/components/Contact.js [client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "default",
    ()=>Contact
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/Documents/NomanHalai-Portfolio/node_modules/react/jsx-dev-runtime.js [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Contact$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__ = __turbopack_context__.i("[project]/Documents/NomanHalai-Portfolio/components/Contact.module.css [client] (css module)");
;
;
function Contact({ data }) {
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("section", {
        id: "contact",
        className: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Contact$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__["default"].section,
        children: [
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("h3", {
                className: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Contact$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__["default"].title,
                children: "Get In Touch"
            }, void 0, false, {
                fileName: "[project]/Documents/NomanHalai-Portfolio/components/Contact.js",
                lineNumber: 6,
                columnNumber: 7
            }, this),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
                className: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Contact$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__["default"].sub,
                children: "I'm always open to interesting opportunities, collaborations, and conversations. Drop me a message!"
            }, void 0, false, {
                fileName: "[project]/Documents/NomanHalai-Portfolio/components/Contact.js",
                lineNumber: 7,
                columnNumber: 7
            }, this),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("a", {
                href: `mailto:${data.email}`,
                className: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Contact$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__["default"].email,
                children: data.email
            }, void 0, false, {
                fileName: "[project]/Documents/NomanHalai-Portfolio/components/Contact.js",
                lineNumber: 8,
                columnNumber: 7
            }, this),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                className: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Contact$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__["default"].links,
                children: [
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("a", {
                        href: data.linkedin,
                        target: "_blank",
                        rel: "noreferrer",
                        className: "btn-primary",
                        children: "LinkedIn ↗"
                    }, void 0, false, {
                        fileName: "[project]/Documents/NomanHalai-Portfolio/components/Contact.js",
                        lineNumber: 10,
                        columnNumber: 9
                    }, this),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("a", {
                        href: `tel:${data.phone}`,
                        className: "btn-outline",
                        children: data.phone
                    }, void 0, false, {
                        fileName: "[project]/Documents/NomanHalai-Portfolio/components/Contact.js",
                        lineNumber: 11,
                        columnNumber: 9
                    }, this)
                ]
            }, void 0, true, {
                fileName: "[project]/Documents/NomanHalai-Portfolio/components/Contact.js",
                lineNumber: 9,
                columnNumber: 7
            }, this)
        ]
    }, void 0, true, {
        fileName: "[project]/Documents/NomanHalai-Portfolio/components/Contact.js",
        lineNumber: 5,
        columnNumber: 5
    }, this);
}
_c = Contact;
var _c;
__turbopack_context__.k.register(_c, "Contact");
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/Documents/NomanHalai-Portfolio/components/Footer.module.css [client] (css module)", ((__turbopack_context__) => {

__turbopack_context__.v({
  "copy": "Footer-module__rwk82q__copy",
  "footer": "Footer-module__rwk82q__footer",
  "logo": "Footer-module__rwk82q__logo",
});
}),
"[project]/Documents/NomanHalai-Portfolio/components/Footer.js [client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "default",
    ()=>Footer
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/Documents/NomanHalai-Portfolio/node_modules/react/jsx-dev-runtime.js [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Footer$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__ = __turbopack_context__.i("[project]/Documents/NomanHalai-Portfolio/components/Footer.module.css [client] (css module)");
;
;
function Footer({ data }) {
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("footer", {
        className: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Footer$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__["default"].footer,
        children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
            className: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Footer$2e$module$2e$css__$5b$client$5d$__$28$css__module$29$__["default"].copy,
            children: [
                "© ",
                new Date().getFullYear(),
                " ",
                data.name,
                " · ",
                data.location
            ]
        }, void 0, true, {
            fileName: "[project]/Documents/NomanHalai-Portfolio/components/Footer.js",
            lineNumber: 6,
            columnNumber: 7
        }, this)
    }, void 0, false, {
        fileName: "[project]/Documents/NomanHalai-Portfolio/components/Footer.js",
        lineNumber: 5,
        columnNumber: 5
    }, this);
}
_c = Footer;
var _c;
__turbopack_context__.k.register(_c, "Footer");
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/Documents/NomanHalai-Portfolio/data/portfolio.json.[json].cjs [client] (ecmascript)", ((__turbopack_context__, module, exports) => {

module.exports = {
    "name": "Noman Halai",
    "title": ".NET Developer",
    "subtitle": "Full-Stack · Ahmedabad, IN",
    "email": "h.nauman001@gmail.com",
    "phone": "+919510888192",
    "linkedin": "https://www.linkedin.com/in/noman-halai-311399195",
    "location": "Ahmedabad, Gujarat",
    "available": true,
    "about": "4 years of hands-on experience designing and shipping scalable web, mobile, and enterprise applications. Specializing in .NET Core, Flutter, and SQL with a focus on clean architecture and real-world impact.",
    "stats": [
        {
            "num": "4+",
            "label": "Years Experience"
        },
        {
            "num": "6",
            "label": "Projects Shipped"
        },
        {
            "num": "2",
            "label": "Companies"
        },
        {
            "num": "8.14",
            "label": "GPA — BCA"
        }
    ],
    "skills": [
        {
            "icon": "⚙️",
            "title": ".NET Ecosystem",
            "color": "blue",
            "tags": [
                ".NET Core",
                "ASP.NET MVC",
                "Web API",
                "C#"
            ]
        },
        {
            "icon": "🌐",
            "title": "Front-End",
            "color": "green",
            "tags": [
                "JavaScript",
                "HTML/CSS",
                "jQuery",
                "Bootstrap"
            ]
        },
        {
            "icon": "📱",
            "title": "Mobile Development",
            "color": "purple",
            "tags": [
                "Flutter",
                "Cross-Platform"
            ]
        },
        {
            "icon": "🗄️",
            "title": "Database & ORM",
            "color": "amber",
            "tags": [
                "MS SQL Server",
                "T-SQL",
                "Entity Framework",
                "Dapper"
            ]
        },
        {
            "icon": "🏗️",
            "title": "Architecture & Tools",
            "color": "coral",
            "tags": [
                "RESTful API",
                "MVC",
                "Git / GitLab",
                "JIRA",
                "Agile"
            ]
        },
        {
            "icon": "🤝",
            "title": "Soft Skills",
            "color": "blue",
            "tags": [
                "Requirement Analysis",
                "Team Collaboration",
                "Problem Solving",
                "Time Management"
            ]
        }
    ],
    "experience": [
        {
            "role": "Sr. .NET Developer",
            "company": "Ocius Technologies",
            "period": "Oct 2022 — Present",
            "color": "blue",
            "desc": "Working on full-stack development of web and mobile applications using .NET technologies. Responsible for designing APIs, database logic, and front-end integration across multiple high-impact projects including multi-platform visitor management systems and enterprise-level CRM tools."
        },
        {
            "role": ".NET Developer",
            "company": "4Sight Technosoft",
            "period": "May 2021 — Oct 2022",
            "color": "purple",
            "desc": "Developed and maintained enterprise and e-commerce applications across the full stack. Involved in end-to-end project execution including coding, testing, and deployment. Built training portals and company management tools with payroll and attendance modules."
        }
    ],
    "projects": [
        {
            "num": "00",
            "period": "Jun 2025 — Present",
            "name": "EnterpriseTek",
            "role": "Full-Stack .NET Developer",
            "desc": "Enterprise warehouse & fulfillment management system handling the full order lifecycle, inventory, client storefronts, and billing. Developed with ASP.NET Core MVC, SQL Server, and Azure AD. Integrated Salesforce, Auth0, and custom PDF/ZPL printing for warehouse operations."
        },
        {
            "num": "01",
            "period": "Feb 2025 — Aug 2025",
            "name": "Visitor Management System",
            "role": "Full-Stack Developer",
            "desc": "Multi-platform visitor & society management system with gate pass generation, resident alerts, check-in/out tracking, and staff monitoring. Built with .NET Web API and Flutter."
        },
        {
            "num": "02",
            "period": "Oct 2022 — May 2025",
            "name": "MarketSync",
            "role": "Full-Stack Developer",
            "desc": "Enterprise-level toolset for managing email campaigns, print mailings, and event workflows. Integrated with Salesforce via secure .NET APIs with scalable modules for large client needs."
        },
        {
            "num": "03",
            "period": "Apr 2022 — Oct 2022",
            "name": "Allure Products",
            "role": "Full-Stack Developer",
            "desc": "B2C e-commerce platform with product listing, shopping cart, order processing, and payment integration. Handled complete front-end and back-end development alongside database design."
        },
        {
            "num": "04",
            "period": "Jan 2022 — Sep 2022",
            "name": "DriveThru System",
            "role": "Full-Stack Developer",
            "desc": "Training portal for finance and insurance brokers with user registration, content modules, and access control. Delivered a cost-effective platform with scalability for license tracking."
        },
        {
            "num": "05",
            "period": "May 2021 — Jun 2022",
            "name": "Company Workdays System",
            "role": "Full-Stack Developer",
            "desc": "Comprehensive company management tool with attendance, payroll, project tracking, and event management modules. Streamlined internal operations through custom dashboards and reporting."
        },
        {
            "num": "06",
            "period": "Jan 2026 — Mar 2026",
            "name": "Gati — Fleet Management",
            "role": "Full-Stack Developer",
            "desc": "A logistics and fleet management mobile app built with Flutter. Features dedicated UI for Admin Panel to manage Yard Supervisors and Port In-charges, enabling streamlined operations across the supply chain."
        }
    ],
    "education": {
        "degree": "Bachelor of Computer Application (BCA)",
        "university": "Bhakta Kavi Narsinh Mehta University",
        "gpa": "8.14",
        "year": "Apr 2022"
    }
};
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/Documents/NomanHalai-Portfolio/pages/index.js [client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "default",
    ()=>Home
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/Documents/NomanHalai-Portfolio/node_modules/react/jsx-dev-runtime.js [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$next$2f$head$2e$js__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/Documents/NomanHalai-Portfolio/node_modules/next/head.js [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Navbar$2e$js__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/Documents/NomanHalai-Portfolio/components/Navbar.js [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Hero$2e$js__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/Documents/NomanHalai-Portfolio/components/Hero.js [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Stats$2e$js__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/Documents/NomanHalai-Portfolio/components/Stats.js [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Skills$2e$js__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/Documents/NomanHalai-Portfolio/components/Skills.js [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Experience$2e$js__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/Documents/NomanHalai-Portfolio/components/Experience.js [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Projects$2e$js__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/Documents/NomanHalai-Portfolio/components/Projects.js [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Contact$2e$js__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/Documents/NomanHalai-Portfolio/components/Contact.js [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Footer$2e$js__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/Documents/NomanHalai-Portfolio/components/Footer.js [client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$data$2f$portfolio$2e$json$2e5b$json$5d2e$cjs__$5b$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/Documents/NomanHalai-Portfolio/data/portfolio.json.[json].cjs [client] (ecmascript)");
;
;
;
;
;
;
;
;
;
;
;
function Home() {
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["Fragment"], {
        children: [
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$next$2f$head$2e$js__$5b$client$5d$__$28$ecmascript$29$__["default"], {
                children: [
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("title", {
                        children: [
                            __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$data$2f$portfolio$2e$json$2e5b$json$5d2e$cjs__$5b$client$5d$__$28$ecmascript$29$__["default"].name,
                            " — ",
                            __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$data$2f$portfolio$2e$json$2e5b$json$5d2e$cjs__$5b$client$5d$__$28$ecmascript$29$__["default"].title
                        ]
                    }, void 0, true, {
                        fileName: "[project]/Documents/NomanHalai-Portfolio/pages/index.js",
                        lineNumber: 16,
                        columnNumber: 9
                    }, this),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("meta", {
                        name: "description",
                        content: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$data$2f$portfolio$2e$json$2e5b$json$5d2e$cjs__$5b$client$5d$__$28$ecmascript$29$__["default"].about
                    }, void 0, false, {
                        fileName: "[project]/Documents/NomanHalai-Portfolio/pages/index.js",
                        lineNumber: 17,
                        columnNumber: 9
                    }, this),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("meta", {
                        name: "keywords",
                        content: "Noman Halai, .NET Developer, Ahmedabad, C#, Flutter, ASP.NET, Full Stack Developer"
                    }, void 0, false, {
                        fileName: "[project]/Documents/NomanHalai-Portfolio/pages/index.js",
                        lineNumber: 18,
                        columnNumber: 9
                    }, this),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("meta", {
                        name: "author",
                        content: "Noman Halai"
                    }, void 0, false, {
                        fileName: "[project]/Documents/NomanHalai-Portfolio/pages/index.js",
                        lineNumber: 19,
                        columnNumber: 9
                    }, this),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("meta", {
                        name: "robots",
                        content: "index, follow"
                    }, void 0, false, {
                        fileName: "[project]/Documents/NomanHalai-Portfolio/pages/index.js",
                        lineNumber: 20,
                        columnNumber: 9
                    }, this),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("meta", {
                        property: "og:title",
                        content: `${__TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$data$2f$portfolio$2e$json$2e5b$json$5d2e$cjs__$5b$client$5d$__$28$ecmascript$29$__["default"].name} — ${__TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$data$2f$portfolio$2e$json$2e5b$json$5d2e$cjs__$5b$client$5d$__$28$ecmascript$29$__["default"].title}`
                    }, void 0, false, {
                        fileName: "[project]/Documents/NomanHalai-Portfolio/pages/index.js",
                        lineNumber: 22,
                        columnNumber: 9
                    }, this),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("meta", {
                        property: "og:description",
                        content: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$data$2f$portfolio$2e$json$2e5b$json$5d2e$cjs__$5b$client$5d$__$28$ecmascript$29$__["default"].about
                    }, void 0, false, {
                        fileName: "[project]/Documents/NomanHalai-Portfolio/pages/index.js",
                        lineNumber: 23,
                        columnNumber: 9
                    }, this),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("meta", {
                        property: "og:type",
                        content: "website"
                    }, void 0, false, {
                        fileName: "[project]/Documents/NomanHalai-Portfolio/pages/index.js",
                        lineNumber: 24,
                        columnNumber: 9
                    }, this),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("meta", {
                        property: "og:url",
                        content: "https://noman-halai.web.app"
                    }, void 0, false, {
                        fileName: "[project]/Documents/NomanHalai-Portfolio/pages/index.js",
                        lineNumber: 25,
                        columnNumber: 8
                    }, this),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("link", {
                        rel: "canonical",
                        href: "https://noman-halai.web.app"
                    }, void 0, false, {
                        fileName: "[project]/Documents/NomanHalai-Portfolio/pages/index.js",
                        lineNumber: 27,
                        columnNumber: 9
                    }, this),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("meta", {
                        name: "viewport",
                        content: "width=device-width, initial-scale=1"
                    }, void 0, false, {
                        fileName: "[project]/Documents/NomanHalai-Portfolio/pages/index.js",
                        lineNumber: 28,
                        columnNumber: 9
                    }, this),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("link", {
                        rel: "icon",
                        href: "/favicon.ico"
                    }, void 0, false, {
                        fileName: "[project]/Documents/NomanHalai-Portfolio/pages/index.js",
                        lineNumber: 29,
                        columnNumber: 9
                    }, this),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("meta", {
                        name: "google-site-verification",
                        content: "BGIWdPCDvn9y_fTqJFmvWDT912mb-_AsbKxy1-ClCE4"
                    }, void 0, false, {
                        fileName: "[project]/Documents/NomanHalai-Portfolio/pages/index.js",
                        lineNumber: 30,
                        columnNumber: 3
                    }, this)
                ]
            }, void 0, true, {
                fileName: "[project]/Documents/NomanHalai-Portfolio/pages/index.js",
                lineNumber: 15,
                columnNumber: 7
            }, this),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("main", {
                className: "split-layout",
                children: [
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                        className: "split-left",
                        children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Hero$2e$js__$5b$client$5d$__$28$ecmascript$29$__["default"], {
                            data: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$data$2f$portfolio$2e$json$2e5b$json$5d2e$cjs__$5b$client$5d$__$28$ecmascript$29$__["default"]
                        }, void 0, false, {
                            fileName: "[project]/Documents/NomanHalai-Portfolio/pages/index.js",
                            lineNumber: 35,
                            columnNumber: 11
                        }, this)
                    }, void 0, false, {
                        fileName: "[project]/Documents/NomanHalai-Portfolio/pages/index.js",
                        lineNumber: 34,
                        columnNumber: 9
                    }, this),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                        className: "split-right",
                        children: [
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Experience$2e$js__$5b$client$5d$__$28$ecmascript$29$__["default"], {
                                experience: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$data$2f$portfolio$2e$json$2e5b$json$5d2e$cjs__$5b$client$5d$__$28$ecmascript$29$__["default"].experience
                            }, void 0, false, {
                                fileName: "[project]/Documents/NomanHalai-Portfolio/pages/index.js",
                                lineNumber: 38,
                                columnNumber: 11
                            }, this),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Projects$2e$js__$5b$client$5d$__$28$ecmascript$29$__["default"], {
                                projects: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$data$2f$portfolio$2e$json$2e5b$json$5d2e$cjs__$5b$client$5d$__$28$ecmascript$29$__["default"].projects
                            }, void 0, false, {
                                fileName: "[project]/Documents/NomanHalai-Portfolio/pages/index.js",
                                lineNumber: 39,
                                columnNumber: 11
                            }, this),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Skills$2e$js__$5b$client$5d$__$28$ecmascript$29$__["default"], {
                                skills: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$data$2f$portfolio$2e$json$2e5b$json$5d2e$cjs__$5b$client$5d$__$28$ecmascript$29$__["default"].skills
                            }, void 0, false, {
                                fileName: "[project]/Documents/NomanHalai-Portfolio/pages/index.js",
                                lineNumber: 40,
                                columnNumber: 11
                            }, this),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Stats$2e$js__$5b$client$5d$__$28$ecmascript$29$__["default"], {
                                stats: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$data$2f$portfolio$2e$json$2e5b$json$5d2e$cjs__$5b$client$5d$__$28$ecmascript$29$__["default"].stats
                            }, void 0, false, {
                                fileName: "[project]/Documents/NomanHalai-Portfolio/pages/index.js",
                                lineNumber: 41,
                                columnNumber: 11
                            }, this),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Contact$2e$js__$5b$client$5d$__$28$ecmascript$29$__["default"], {
                                data: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$data$2f$portfolio$2e$json$2e5b$json$5d2e$cjs__$5b$client$5d$__$28$ecmascript$29$__["default"]
                            }, void 0, false, {
                                fileName: "[project]/Documents/NomanHalai-Portfolio/pages/index.js",
                                lineNumber: 42,
                                columnNumber: 11
                            }, this)
                        ]
                    }, void 0, true, {
                        fileName: "[project]/Documents/NomanHalai-Portfolio/pages/index.js",
                        lineNumber: 37,
                        columnNumber: 9
                    }, this),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Navbar$2e$js__$5b$client$5d$__$28$ecmascript$29$__["default"], {}, void 0, false, {
                        fileName: "[project]/Documents/NomanHalai-Portfolio/pages/index.js",
                        lineNumber: 44,
                        columnNumber: 9
                    }, this)
                ]
            }, void 0, true, {
                fileName: "[project]/Documents/NomanHalai-Portfolio/pages/index.js",
                lineNumber: 33,
                columnNumber: 7
            }, this),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$node_modules$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$components$2f$Footer$2e$js__$5b$client$5d$__$28$ecmascript$29$__["default"], {
                data: __TURBOPACK__imported__module__$5b$project$5d2f$Documents$2f$NomanHalai$2d$Portfolio$2f$data$2f$portfolio$2e$json$2e5b$json$5d2e$cjs__$5b$client$5d$__$28$ecmascript$29$__["default"]
            }, void 0, false, {
                fileName: "[project]/Documents/NomanHalai-Portfolio/pages/index.js",
                lineNumber: 46,
                columnNumber: 7
            }, this)
        ]
    }, void 0, true);
}
_c = Home;
var _c;
__turbopack_context__.k.register(_c, "Home");
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[next]/entry/page-loader.ts { PAGE => \"[project]/Documents/NomanHalai-Portfolio/pages/index.js [client] (ecmascript)\" } [client] (ecmascript)", ((__turbopack_context__, module, exports) => {

const PAGE_PATH = "/";
(window.__NEXT_P = window.__NEXT_P || []).push([
    PAGE_PATH,
    ()=>{
        return __turbopack_context__.r("[project]/Documents/NomanHalai-Portfolio/pages/index.js [client] (ecmascript)");
    }
]);
// @ts-expect-error module.hot exists
if ("TURBOPACK compile-time truthy", 1) {
    // @ts-expect-error module.hot exists
    module.hot.dispose(function() {
        window.__NEXT_P.push([
            PAGE_PATH
        ]);
    });
}
}),
"[hmr-entry]/hmr-entry.js { ENTRY => \"[project]/Documents/NomanHalai-Portfolio/pages/index\" }", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.r("[next]/entry/page-loader.ts { PAGE => \"[project]/Documents/NomanHalai-Portfolio/pages/index.js [client] (ecmascript)\" } [client] (ecmascript)");
}),
]);

//# sourceMappingURL=%5Broot-of-the-server%5D__11dp7n7._.js.map