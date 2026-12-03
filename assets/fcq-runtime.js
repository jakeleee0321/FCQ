/*
 * FCQ page runtime
 *
 * Each page keeps its markup in <template id="fcq-tpl"> and its behaviour in a
 * `class Component extends FcqPage` script. This file turns the template into a
 * Preact view and mounts the page into <div id="fcq-app">.
 *
 * Template syntax
 *   {{ a.b }}                              a value, in text or in an attribute
 *   <sc-if value="{{ cond }}"> … </sc-if>   shown only while cond is truthy
 *   <sc-for list="{{ items }}" as="x"> … </sc-for>
 *                                          repeated once per item, with x in scope
 *   onClick="{{ fn }}"                     events, React-style names
 *   ref="{{ fn }}"                         called with the element
 *   hint-* attributes are ignored.
 */
(function () {
  'use strict';
  var P = window.preact;
  var FCQ = (window.FCQ = window.FCQ || {});
  if (!P) return;
  var h = P.h;
  var ONE = /^\{\{\s*([^{}]*?)\s*\}\}$/;
  var ANY = /\{\{\s*([^{}]*?)\s*\}\}/g;
  var TEXTY = /^(text|search|email|url|tel|password|number)$/;

  function expr(src) {
    var s = String(src).trim();
    if (s === 'true') return function () { return true; };
    if (s === 'false') return function () { return false; };
    if (s === 'null') return function () { return null; };
    if (/^-?\d+(\.\d+)?$/.test(s)) {
      var n = Number(s);
      return function () { return n; };
    }
    var q = /^(['"])(.*)\1$/.exec(s);
    if (q) {
      var str = q[2];
      return function () { return str; };
    }
    var segs = s.split('.');
    var first = segs[0];
    if (segs.length === 1) return function (sc) { return sc[first]; };
    return function (sc) {
      var v = sc[first];
      for (var i = 1; i < segs.length; i++) {
        if (v == null) return undefined;
        v = v[segs[i]];
      }
      return v;
    };
  }

  function show(v) {
    return v == null || v === false || v === true ? '' : String(v);
  }

  function interp(text) {
    var parts = [];
    var last = 0;
    var m;
    ANY.lastIndex = 0;
    while ((m = ANY.exec(text))) {
      if (m.index > last) parts.push(text.slice(last, m.index));
      parts.push(expr(m[1]));
      last = ANY.lastIndex;
    }
    if (last < text.length) parts.push(text.slice(last));
    return function (sc) {
      var out = '';
      for (var i = 0; i < parts.length; i++) {
        var p = parts[i];
        out += typeof p === 'string' ? p : show(p(sc));
      }
      return out;
    };
  }

  // React-style event names, with React's meaning: focus and blur bubble,
  // and change on a text field fires on every keystroke.
  function eventProp(name, el) {
    var n = name.toLowerCase();
    if (n === 'onfocus') return 'onfocusin';
    if (n === 'onblur') return 'onfocusout';
    if (n === 'ondoubleclick') return 'ondblclick';
    if (n === 'onchange') {
      var tag = el.localName;
      var type = (el.getAttribute('type') || 'text').toLowerCase();
      if (tag === 'textarea' || (tag === 'input' && TEXTY.test(type))) return 'oninput';
    }
    return n;
  }

  function compileKids(node) {
    var out = [];
    for (var c = node.firstChild; c; c = c.nextSibling) {
      var r = compileNode(c);
      if (r !== null) out.push(r);
    }
    return out;
  }

  function runKids(kids, sc) {
    var out = new Array(kids.length);
    for (var i = 0; i < kids.length; i++) {
      var k = kids[i];
      out[i] = typeof k === 'function' ? k(sc) : k;
    }
    return out;
  }

  function compileNode(node) {
    if (node.nodeType === 3) {
      var t = node.data;
      return t.indexOf('{{') < 0 ? t : interp(t);
    }
    if (node.nodeType !== 1) return null;
    return compileEl(node);
  }

  function holeOf(el, attr) {
    var v = el.getAttribute(attr) || '';
    var m = ONE.exec(v);
    return m ? expr(m[1]) : function () { return undefined; };
  }

  function compileEl(el) {
    var tag = el.localName;
    var kids = compileKids(tag === 'template' ? el.content : el);
    if (tag === 'sc-if') {
      var cond = holeOf(el, 'value');
      return function (sc) { return cond(sc) ? runKids(kids, sc) : null; };
    }
    if (tag === 'sc-for') {
      var list = holeOf(el, 'list');
      var as = el.getAttribute('as') || 'item';
      return function (sc) {
        var arr = list(sc);
        if (!arr || !arr.length) return null;
        var out = new Array(arr.length);
        for (var i = 0; i < arr.length; i++) {
          var inner = Object.create(sc);
          inner[as] = arr[i];
          out[i] = runKids(kids, inner);
        }
        return out;
      };
    }
    var fixed = null;
    var dyn = [];
    for (var i = 0; i < el.attributes.length; i++) {
      var a = el.attributes[i];
      var name = a.name;
      var val = a.value;
      if (name.indexOf('hint-') === 0) continue;
      var one = ONE.exec(val);
      if (one && name.length > 2 && name.charAt(0) === 'o' && name.charAt(1) === 'n') {
        dyn.push([eventProp(name, el), expr(one[1])]);
      } else if (one) {
        dyn.push([name, expr(one[1])]);
      } else if (val.indexOf('{{') >= 0) {
        dyn.push([name, interp(val)]);
      } else {
        (fixed || (fixed = {}))[name] = val;
      }
    }
    return function (sc) {
      var p = {};
      if (fixed) for (var k in fixed) p[k] = fixed[k];
      for (var j = 0; j < dyn.length; j++) p[dyn[j][0]] = dyn[j][1](sc);
      return h(tag, p, runKids(kids, sc));
    };
  }

  FCQ.compile = function (root) {
    return compileEl(root);
  };

  class DCLogic extends P.Component {
    render() {
      return FCQ.view(this.renderVals());
    }
  }
  window.DCLogic = DCLogic;

  function fail(host, err) {
    if (window.console && console.error) console.error(err);
    if (!host) return;
    host.innerHTML = '';
    var box = document.createElement('p');
    box.setAttribute('role', 'alert');
    box.style.cssText = 'max-width:32em;margin:15vh auto;padding:0 20px;font:16px/1.6 system-ui,sans-serif;text-align:center';
    box.textContent = '화면을 불러오지 못했어요. 새로고침해 보시고, 그래도 안 되면 다른 브라우저로 열어 주세요.';
    host.appendChild(box);
  }

  FCQ.boot = function (Comp) {
    var host = document.getElementById('fcq-app');
    try {
      var tpl = document.getElementById('fcq-tpl');
      var root = tpl && tpl.content ? tpl.content.firstElementChild : null;
      if (!root) throw new Error('FCQ: page template not found');
      FCQ.view = compileEl(root);
      P.render(h(Comp, null), host);
    } catch (err) {
      fail(host, err);
    }
  };
})();
