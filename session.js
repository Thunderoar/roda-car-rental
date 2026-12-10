(() => {
    const endpoint = new URL('api.php?action=me', document.currentScript.src);
    const key = 'roda-account-change:' + endpoint.pathname;
    let channel;
    try { channel = new BroadcastChannel(key); } catch {}

    function watch(check) {
        let pending;
        const schedule = () => {
            clearTimeout(pending);
            pending = setTimeout(check, 50);
        };
        const whenVisible = () => { if (!document.hidden) schedule(); };
        window.addEventListener('pageshow', whenVisible);
        window.addEventListener('focus', whenVisible);
        document.addEventListener('visibilitychange', whenVisible);
        channel?.addEventListener('message', schedule);
        if (!channel) window.addEventListener('storage', event => { if (event.key === key) schedule(); });
    }

    function changed() {
        if (channel) {
            channel.postMessage(null);
        } else {
            try { localStorage.setItem(key, String(Date.now()) + Math.random()); } catch {}
        }
    }

    async function read() {
        const response = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: '{}',
            signal: AbortSignal.timeout(12000)
        });
        if (!response.ok) throw new Error('Session check failed');
        const session = await response.json();
        const user = session?.user;
        if (typeof session?.staff !== 'boolean' || (user !== null &&
            (!user?.id || typeof user.name !== 'string' || typeof user.email !== 'string'))) {
            throw new Error('Session response was invalid');
        }
        return session;
    }

    window.rodaSession = { watch, changed, read };
})();
