/* ============================================================
   全局配置
   通过 FastAPI 打开网页时，默认使用页面所在的地址
   部署到其他地址时，在引入本文件前设置 window.API_BASE_URL
   或通过 URL 参数 ?api=https://xxx 临时覆盖
   ============================================================ */
(function () {
  const params = new URLSearchParams(location.search);
  const fromUrl = params.get('api');
  if (fromUrl) {
    window.API_BASE_URL = fromUrl;
  } else if (!window.API_BASE_URL) {
    window.API_BASE_URL = ['http:', 'https:'].includes(location.protocol)
      ? location.origin
      : 'http://127.0.0.1:8000';
  }
})();

