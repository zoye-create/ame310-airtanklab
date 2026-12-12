// on streamlit the lab runs inside a frame, so send the calculations to app.py
if (window.parent !== window && location.pathname.includes('/component/')) {
    const waiting = [];
    let active = null;
    let connected = false;
    let lastHeight = 0;

    function send(type, details) {
        window.parent.postMessage({isStreamlitMessage: true, type: 'streamlit:' + type, ...details}, '*');
    }

    function resizeLab() {
        const height = Math.ceil(document.body.getBoundingClientRect().height) + 20;
        if (height !== lastHeight) {
            lastHeight = height;
            send('setFrameHeight', {height});
        }
    }

    // wait for each answer so a fast click can't replace a pending request
    function nextRequest() {
        if (!connected || active || waiting.length === 0) return;
        active = waiting.shift();
        send('setComponentValue', {value: active.request, dataType: 'json'});
    }

    window.askStreamlit = function(action, data) {
        return new Promise((resolve, reject) => {
            const id = crypto.randomUUID();
            waiting.push({request: {id, action, data}, resolve, reject});
            nextRequest();
        });
    };

    window.addEventListener('message', event => {
        if (event.source !== window.parent || event.data?.type !== 'streamlit:render') return;
        connected = true;
        const reply = event.data.args.reply;
        if (active && reply && active.request.id === reply.id) {
            if (reply.error) active.reject(new Error(reply.error));
            else active.resolve(reply.result);
            active = null;
        }
        resizeLab();
        nextRequest();
    });

    new ResizeObserver(resizeLab).observe(document.body);
    send('componentReady', {apiVersion: 1});
}
