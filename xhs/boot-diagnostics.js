(function () {
  var settled = false;

  function showFailure(title, detail) {
    if (settled) return;

    // This file is loaded from <head>, before #app exists.
    // Resolve the mount node when the failure is actually displayed.
    var app = document.getElementById('app');
    if (!app && document.body) {
      app = document.createElement('div');
      app.id = 'app';
      document.body.appendChild(app);
    }
    if (!app) return;

    settled = true;
    app.innerHTML = '';
    var panel = document.createElement('main');
    panel.style.cssText = 'max-width:560px;margin:0 auto;padding:36px 20px;color:#555;font:14px/1.7 -apple-system,BlinkMacSystemFont,sans-serif';
    var heading = document.createElement('h1');
    heading.style.cssText = 'font-size:20px;font-weight:600';
    heading.textContent = '照片月历暂时无法启动';
    var message = document.createElement('p');
    message.textContent = title;
    panel.appendChild(heading);
    panel.appendChild(message);
    if (detail) {
      var info = document.createElement('p');
      info.style.cssText = 'color:#888;font-size:12px;word-break:break-word';
      info.textContent = detail;
      panel.appendChild(info);
    }
    app.appendChild(panel);
  }

  window.addEventListener('error', function (event) {
    var target = event.target;
    if (target && target.tagName === 'SCRIPT') {
      showFailure('应用脚本加载失败，请检查小工具代码包是否完整。', target.src || '');
    } else if (event.message) {
      showFailure('应用启动时发生脚本错误。', event.message + (event.filename ? ' (' + event.filename + ':' + event.lineno + ')' : ''));
    }
  }, true);

  window.addEventListener('unhandledrejection', function (event) {
    var reason = event.reason;
    showFailure('应用初始化失败，请将此页面反馈给开发者。', reason && reason.message ? reason.message : String(reason || '未知错误'));
  });

  window.setTimeout(function () {
    if (!window.__PHOTO_CALENDAR_MOUNTED__) {
      showFailure('应用脚本已加载，但页面未能完成启动。请将此提示反馈给开发者。', '启动检测超时（12 秒）');
    }
  }, 12000);

  window.__PHOTO_CALENDAR_BOOT_FAIL__ = showFailure;
})();
