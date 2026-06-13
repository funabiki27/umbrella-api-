const axios = require('axios');
const functions = require('@google-cloud/functions-framework');

functions.http('checkUmbrella', async (req, res) => {
  try {
    // 兵庫県の天気予報データ (280000.json) を取得
    const response = await axios.get('https://www.jma.go.jp/bosai/forecast/data/forecast/280000.json');
    const data = response.data;
    
    const forecast = data[0];
    
    // timeSeries[0]: 天気情報
    const weatherSeries = forecast.timeSeries[0];
    const southernWeatherArea = weatherSeries.areas.find(a => a.area.code === "280010");
    // 天気テキストに含まれる全角スペースを半角スペースに置換（読み上げ時の間を整える）
    const todayWeather = southernWeatherArea.weathers[0].replace(/　/g, ' '); 
    
    // timeSeries[1]: 降水確率情報
    const popSeries = forecast.timeSeries[1];
    const southernPopArea = popSeries.areas.find(a => a.area.code === "280010");
    
    // 今日の日付文字列
    const todayDateStr = new Date().toLocaleDateString('ja-JP', { timeZone: 'Asia/Tokyo' });
    let maxPop = 0;
    
    // timeDefines の日付を確認し、今日の降水確率の最大値を計算
    popSeries.timeDefines.forEach((timeStr, index) => {
      const timeDateStr = new Date(timeStr).toLocaleDateString('ja-JP', { timeZone: 'Asia/Tokyo' });
      if (timeDateStr === todayDateStr) {
        const pop = parseInt(southernPopArea.pops[index], 10);
        if (!isNaN(pop) && pop > maxPop) {
          maxPop = pop;
        }
      }
    });

    // 取得タイミングによっては今日のpopsがない（例：夜23時など）場合
    // その時は取得できた一番最初のpopsを保険として使用する
    if (maxPop === 0 && southernPopArea.pops.length > 0) {
      maxPop = Math.max(...southernPopArea.pops.slice(0, 2).map(p => parseInt(p, 10) || 0));
    }

    let needUmbrella = false;
    let advice = "";
    
    // 判定ロジック
    if (maxPop >= 50 || todayWeather.includes('雨') || todayWeather.includes('雪')) {
      needUmbrella = true;
      advice = "傘を持っていきましょう。";
    } else if (maxPop >= 30 || todayWeather.includes('一時雨') || todayWeather.includes('所により')) {
      needUmbrella = true;
      advice = "念のため折りたたみ傘を持っておくと安心です。";
    } else {
      needUmbrella = false;
      advice = "傘は必要ありません。いってらっしゃい！";
    }
    
    const message = `今日の神戸市灘区は、${todayWeather}の予報です。降水確率は最大で${maxPop}パーセントです。${advice}`;
    
    res.set('Content-Type', 'text/plain; charset=utf-8');
    res.status(200).send(message);
    
  } catch (error) {
    console.error(error);
    res.status(500).send("天気データの取得に失敗しました。");
  }
});
