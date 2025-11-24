// ==UserScript==
// @name         ClassCard Macro
// @namespace    http://tampermonkey.net/
// @version      1.3
// @description  Automate ClassCard Matching Game
// @author       kimminkyuol
// @match        https://www.classcard.net/*
// @icon         https://www.google.com/s2/favicons?sz=64&domain=classcard.net
// @grant        none
// ==/UserScript==

(function () {
    'use strict';

    // 설정
    const STORAGE_KEY = 'classcard_macro_dict';
    const AUTO_START_KEY = 'classcard_macro_running';
    const MATCH_DELAY = 1600; // 너무 작으면 작동하지 않습니다.

    // 상태
    let loopId = null;
    let statusBox = null;
    let mainBtn = null;

    // --- UI ---

    function createStatusBox() {
        if (document.getElementById('cc-macro-status')) return document.getElementById('cc-macro-status');
        const box = document.createElement('div');
        box.id = 'cc-macro-status';
        box.style.position = 'fixed';
        box.style.top = '60px';
        box.style.right = '10px';
        box.style.zIndex = '10000';
        box.style.padding = '10px';
        box.style.backgroundColor = 'rgba(0, 0, 0, 0.8)';
        box.style.color = '#fff';
        box.style.borderRadius = '5px';
        box.style.fontSize = '12px';
        box.style.maxWidth = '250px';
        box.style.whiteSpace = 'pre-wrap';
        box.innerText = 'Macro Ready';
        document.body.appendChild(box);
        statusBox = box;
        return box;
    }

    function updateStatus(msg) {
        if (!statusBox) createStatusBox();
        statusBox.innerText = `${msg}`;
    }

    function createButton(text, onClick, color = '#4CAF50') {
        if (document.getElementById('cc-macro-btn')) {
            const existing = document.getElementById('cc-macro-btn');
            existing.innerText = text;
            existing.style.backgroundColor = color;
            existing.onclick = onClick;
            return existing;
        }

        const btn = document.createElement('button');
        btn.id = 'cc-macro-btn';
        btn.innerText = text;
        btn.style.position = 'fixed';
        btn.style.top = '10px';
        btn.style.right = '10px';
        btn.style.zIndex = '10000';
        btn.style.padding = '10px 20px';
        btn.style.backgroundColor = color;
        btn.style.color = 'white';
        btn.style.border = 'none';
        btn.style.borderRadius = '5px';
        btn.style.cursor = 'pointer';
        btn.style.boxShadow = '0 2px 5px rgba(0,0,0,0.2)';
        btn.addEventListener('click', onClick);
        document.body.appendChild(btn);
        mainBtn = btn;
        return btn;
    }

    function removeUI() {
        if (statusBox) statusBox.remove();
        if (mainBtn) mainBtn.remove();
        statusBox = null;
        mainBtn = null;
        if (loopId) clearInterval(loopId);
        loopId = null;
    }

    // --- Logic ---

    function saveCard() {
        const engElements = document.querySelectorAll('.flip-body > .flip-card > .ex_front');
        const korElements = document.querySelectorAll('.flip-body > .flip-card > .ex_back');

        if (engElements.length === 0) {
            updateStatus("카드를 찾을 수 없음");
            return;
        }

        const wordDict = {};
        let count = 0;
        for (let i = 0; i < engElements.length; i++) {
            const eng = engElements[i].innerHTML.trim();
            let kor = korElements[i].innerHTML.trim();
            if (kor.includes('<br>')) {
                kor = kor.split('<br>')[0].trim();
            }

            if (eng && kor) {
                wordDict[eng] = kor;
                count++;
            }
        }
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(wordDict));
        updateStatus(`카드 ${count}개 저장 완료`);
        return count;
    }

    function handleSetPage() {
        createStatusBox();
        saveCard();
        createButton('카드 저장하기', () => {
            const count = saveCard();
            alert(`카드 ${count}개 저장 완료`);
        });
    }

    function handleGamePage() {
        createStatusBox();
        const wordDictStr = sessionStorage.getItem(STORAGE_KEY);
        if (!wordDictStr) {
            updateStatus("카드 정보가 없습니다");
            createButton('카드 정보 없음', () => { alert('카드를 먼저 저장하세요.') }, '#999');
            return;
        }

        const wordDict = JSON.parse(wordDictStr);
        const autoStart = sessionStorage.getItem(AUTO_START_KEY) === 'true';

        // setInterval 작동 안함
        let timerWorker = null;

        function startMacro() {
            sessionStorage.setItem(AUTO_START_KEY, 'true');
            updateStatus("매크로 시작 중");
            if (mainBtn) {
                mainBtn.innerText = '매크로 중지';
                mainBtn.style.backgroundColor = '#f44336';
            }

            if (timerWorker) timerWorker.terminate();

            const blob = new Blob([`
                let intervalId = null;
                self.onmessage = function(e) {
                    if (e.data.command === 'start') {
                        if (intervalId) clearInterval(intervalId);
                        intervalId = setInterval(() => {
                            self.postMessage('tick');
                        }, ${MATCH_DELAY});
                    } else if (e.data.command === 'stop') {
                        if (intervalId) clearInterval(intervalId);
                        intervalId = null;
                    }
                };
            `], { type: 'application/javascript' });

            timerWorker = new Worker(window.URL.createObjectURL(blob));
            timerWorker.onmessage = function (e) {
                if (e.data === 'tick') {
                    gameLoop();
                }
            };
            timerWorker.postMessage({ command: 'start' });

            gameLoop();
        }

        function stopMacro() {
            sessionStorage.removeItem(AUTO_START_KEY);
            updateStatus("메크로 중지됨");
            if (mainBtn) {
                mainBtn.innerText = '매크로 시작';
                mainBtn.style.backgroundColor = '#4CAF50';
            }

            if (timerWorker) {
                timerWorker.terminate();
                timerWorker = null;
            }
            if (loopId) clearInterval(loopId);
            loopId = null;
        }

        createButton(autoStart ? '매크로 중지' : '매크로 시작', () => {
            if (sessionStorage.getItem(AUTO_START_KEY) === 'true') {
                stopMacro();
            } else {
                startMacro();
            }
        }, autoStart ? '#f44336' : '#4CAF50');

        if (autoStart) {
            updateStatus("다시 시작하는 중");
            startMacro();
        } else {
            updateStatus(`단어 ${Object.keys(wordDict).length}개 준비 완료`);
        }

        function gameLoop() {
            if (!window.location.href.includes('/Match/') && !window.location.href.includes('/Battle/') && !document.querySelector('#left_card_0')) {
                return;
            }

            try {
                // 타이머 확인
                const minutesEl = document.querySelector('.minutes');
                const secondsEl = document.querySelector('.seconds');
                if (minutesEl && secondsEl) {
                    if (minutesEl.innerText === '00' && secondsEl.innerText === '00') {
                        stopMacro();
                        updateStatus("시간 초과");
                        return;
                    }
                }

                // 카드 스캔
                const leftCards = [];
                const rightCards = [];
                for (let i = 0; i < 4; i++) {
                    const lCard = document.querySelector(`#left_card_${i}`);
                    const rCard = document.querySelector(`#right_card_${i}`);

                    if (lCard) {
                        const visible = lCard.offsetParent !== null;
                        const textEl = lCard.querySelector('.match-text > div');
                        const text = textEl ? textEl.innerHTML.trim() : "NO_TEXT_EL";

                        if (visible && textEl) {
                            leftCards.push({ element: lCard, text: text });
                        }
                    }

                    if (rCard) {
                        const visible = rCard.offsetParent !== null;
                        const textEl = rCard.querySelector('.match-text > div');
                        const text = textEl ? textEl.innerHTML.trim() : "NO_TEXT_EL";

                        if (visible && textEl) {
                            rightCards.push({ element: rCard, text: text });
                        }
                    }
                }

                updateStatus(`스캔 중... (${leftCards.length}L / ${rightCards.length}R)`);

                // 매칭
                for (const l of leftCards) {
                    const expectedKor = wordDict[l.text];
                    if (!expectedKor) {
                        continue;
                    }

                    for (const r of rightCards) {
                        if (r.text.includes(expectedKor) || expectedKor.includes(r.text)) {
                            updateStatus(`${l.text.substring(0, 10)}...`);
                            l.element.click();
                            r.element.click();
                            return;
                        }
                    }
                }
            } catch (e) {
                console.error("오류: ", e);
                updateStatus("오류: " + e.message);
            }
        }
    }

    function route() {
        const url = window.location.href;
        if (url.includes('/set/')) {
            if (!document.querySelector('#cc-macro-btn') || mainBtn?.innerText === '매크로 시작') {
                removeUI();
                handleSetPage();
            }
        } else if (url.includes('/Match/') || url.includes('/Battle/') || document.querySelector('#left_card_0')) {
            if (!document.querySelector('#cc-macro-btn')) {
                handleGamePage();
            }
        } else {
            removeUI();
        }
    }

    // 초기화
    window.addEventListener('load', route);
    if (document.readyState === 'complete') route();

})();
