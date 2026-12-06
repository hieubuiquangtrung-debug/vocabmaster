import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import * as jsxRuntime from 'react/jsx-runtime';

// Render the actual StudentArea function with real React hooks; stub only its
// child components, Firebase draft integration and browser location.
const source = fs.readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
const tree = ts.createSourceFile('App.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const component = tree.statements.find(n => ts.isFunctionDeclaration(n) && n.name?.text === 'StudentArea');
assert(component, 'StudentArea exists');
const compiled = ts.transpileModule(component.getText(tree), {compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
const stubs = {
  require: name => {assert.equal(name,'react/jsx-runtime');return jsxRuntime;},
  exports: {},
  useState: React.useState, useRef: React.useRef, useEffect: React.useEffect,
  window: {location:{search:''}},
  useAnswerDraft: () => ({ready:true}), contentSignature: () => '',
  ArcadeStudentHome: ({verification}) => verification,
  UserCheck: () => null, ArrowRight: () => null, ArcadeCompanion: () => null, AvatarIdentity: () => null,
  SmartLearning: () => null, CompetitionNotice: () => null, Leaderboard: () => null,
};
const StudentArea = new Function(...Object.keys(stubs), compiled+'\nreturn StudentArea;')(...Object.values(stubs));
const props={sets:[],vocabTests:[],activeSet:null,activeStudyMode:'menu',studentCode:'',studentName:'',studentClass:'',loginCode:'001',isStudentVerified:false};
const guest = renderToStaticMarkup(React.createElement(StudentArea, props));
assert.match(guest, /type="text"/);assert.match(guest, /value="001"/);assert.match(guest, /Ẩn mã/);assert.match(guest, /Đăng nhập/);
const signedIn=renderToStaticMarkup(React.createElement(StudentArea,{...props,isStudentVerified:true,studentCode:'001',studentName:'Test student',studentClass:'Test class'}));
assert.match(signedIn,/Đã đăng nhập/);assert.match(signedIn,/Test student/);assert.doesNotMatch(signedIn,/Ẩn mã/);
console.log('PASS: real React StudentArea guest and signed-in render; Firebase and child components mocked.');
