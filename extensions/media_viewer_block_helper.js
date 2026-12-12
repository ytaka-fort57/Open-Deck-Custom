//メディアビューワー停止用
(() => {
    let opd_send_media_info_token = null;
    //カラム側の画像表示を停止させて、表示画像などの情報をOPD側に渡す
    //引用内のメディアをクリックした場合は、外側のポストではなく引用側のメディアを優先する。
    document.addEventListener("click", (e) => {
        // ネイティブ動画コントロールと再生/一時停止ボタンは、拡大ビューアーに渡さない。
        // 動画コントロールの内部要素は Shadow DOM のため、composedPath で確認する。
        const click_path = typeof e.composedPath === "function" ? e.composedPath() : [e.target];
        const is_playback_control = click_path.some((element) => {
            if(element?.tagName === "VIDEO"){
                return true;
            }
            const label = element?.getAttribute?.("aria-label")?.trim().toLocaleLowerCase();
            return label === "play" || label === "pause" || label === "再生" || label === "一時停止";
        });
        if(is_playback_control){
            return;
        }

        //Alt(Option)キーが押されている場合はメディアビューワーを使用しないようにする
        if (e.altKey) {
            const target_root = e.target.closest('div[data-testid="cellInnerDiv"]');
            if (target_root) {
                e.preventDefault();
                e.stopPropagation();
                e.stopImmediatePropagation();
            
                const target = e.target.closest('a[href]')
                if (target){
                    target.click();
                }
            }
            return;
        }

        //引用の場合に格納される
        const quoted = e.target.closest('div.mx-auto.aspect-video, div[tabindex="0"][role="link"]');
        // 通常のメディア付きツイート
        const img = e.target.closest('img, div[data-testid="videoComponent"]');
        const new_media = find_new_client_media(e.target, img, quoted);
        if(new_media){
            // 再生 URL を取得できない場合は X でそのまま開く。
            if(new_media.selected_index !== -1){
                open_viewer(e, img, new_media.media_details, new_media.selected_index);
            }
            return;
        }
        if (!img) return;

        //プレイヤーが動作している場合のPropsを取得する
        let video_wrapper_props = null;
        if(img.getAttribute("data-testid") === "videoComponent"){
            video_wrapper_props = get_props(img.querySelector('div[tabindex="0"]'), "Props");
        }

        //ルートのPropsを取得
        let root_props = get_props(img.closest('div[aria-labelledby][id]'), "Props");//:not([data-testid="card.wrapper"])
        if(quoted){
            root_props = get_props(quoted, "Props")
        }

        //プレイヤーが存在している場合の現在再生ソースを取得
        const current_video_source = video_wrapper_props?.children?.props?.playerState;

        //メディアソースの一覧を取得
        let media_details = root_props?.children?.[1]?.props?.children?.[0]?.props?.mediaDetails;

        //引用の場合のメディアソースの一覧を取得
        let media_details_quoted = root_props?.children?.[2]?.props?.tweet?.extended_entities?.media;
        if(quoted){
            //Xはカラム幅や遅延描画によって引用カードのchildren構造を変える。
            //固定添字ではなく、クリックした画像URLに対応するメディア配列を引用カード内から探す。
            media_details_quoted = find_media_details(root_props, img?.src, current_video_source?.posterImage);
            media_details = media_details_quoted ?? media_details;
        }else{
            media_details ??= media_details_quoted;
        }

        //TwitterCardなどの場合は、一旦対象外とする
        if(!Array.isArray(media_details) || media_details.length === 0) return;
        
        const selected_index = media_details.findIndex((media) => {
            const url = media?.media_url_https;
            return media_url_matches(img.src, url) || (url && current_video_source?.posterImage === url);
        });
        open_viewer(e, img, media_details, Math.max(selected_index, 0));
    }, true);

    function open_viewer(e, img, media_details, selected_index){
        const detail = JSON.stringify({ token: opd_send_media_info_token, media_info: media_details, selected_index });
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();

        //動画をミュートにする
        const video_elem = img?.querySelector("video");
        if(video_elem){
            video_elem.pause();
            video_elem.muted = true;
        }

        window.parent.document.dispatchEvent(new CustomEvent('opd_send_media_info', {
            bubbles: true,
            composed: true,
            detail,
        }));
    }

    function find_new_client_media(target, img, quoted){
        const media_link = target.closest('a[data-engagement-action="media"]');
        let fiber = get_props(img ?? target, "Fiber");
        // アイコン内の SVG などに Fiber がない場合は、メディアリンクを起点にする。
        fiber ??= get_props(media_link, "Fiber");
        let selected_url = null;
        let entities = null;
        let environment = null;
        const img_src = img?.src;
        for(let hop = 0; fiber && hop < 60; hop++, fiber = fiber.return){
            const props = fiber.memoizedProps;
            selected_url ??= props?.media?.media_url_https;
            if(typeof props?.environment?.getStore === "function"){
                environment ??= props.environment;
            }
            const tweet_media = props?.tweet?.media_entities2;
            if(!entities && Array.isArray(tweet_media)){
                const selected = tweet_media.find((media) => (
                    selected_url ? media?.media_url_https === selected_url : media_url_matches(img_src, media?.media_url_https)
                ));
                // 最寄りのポストに一致しない場合は、引用元のメディアを誤選択しない。
                if(!selected) break;
                selected_url = selected.media_url_https;
                entities = tweet_media;
            }
            if(entities && environment) break;
        }
        if(!entities && img && quoted){
            // 小型引用カードではメディア一覧がクリック先の祖先 Fiber ではなくカードの props にある。
            const quoted_media = get_props(quoted, "Props")?.children?.props?.tweet?.media_entities2;
            const selected = Array.isArray(quoted_media) && quoted_media.find((media) => (
                img_src ? media_url_matches(img_src, media?.media_url_https) : media?.media_url_https === selected_url
            ));
            if(selected){
                selected_url = selected.media_url_https;
                entities = quoted_media;
            }
        }
        if(!entities) return null;

        const source = environment?.getStore()?.getSource?.();
        const media_details = entities.map((media) => to_viewer_media(media, source)).filter(Boolean);
        const selected_index = media_details.findIndex((media) => media.media_url_https === selected_url);
        return { media_details, selected_index };
    }

    function to_viewer_media(media, source){
        if(typeof media?.media_url_https !== "string" || !is_https(media.media_url_https)) return null;
        const record = media.__id && source?.get?.(media.__id);
        const info = {
            type: media.type,
            media_url_https: media.media_url_https,
            id_str: record?.id_str ?? media.id_str,
        };
        if(media.type === "photo") return info;
        if(media.type !== "video" && media.type !== "animated_gif") return null;

        const video_ref = record?.video_info?.__ref;
        const relay_video = video_ref && source?.get?.(video_ref);
        const refs = relay_video?.variants?.__refs;
        const relay_variants = https_variants(Array.isArray(refs) ? refs.map((ref) => source.get(ref)) : null);
        const variants = (relay_variants.length > 0 ? relay_variants : https_variants(media.video_info?.variants))
            .map(({ url, bitrate, content_type }) => ({ url, bitrate, content_type }));
        return variants.length > 0 ? { ...info, video_info: { variants } } : null;
    }

    function https_variants(variants){
        return Array.isArray(variants) ? variants.filter((variant) => is_https(variant?.url)) : [];
    }

    function is_https(url){
        return typeof url === "string" && URL.canParse(url) && new URL(url).protocol === "https:";
    }
    //ReactProps取得関数
    function get_props(elem, type){
        if (!elem) return;
        const prop_type = type === "Props" ? type : "Fiber";
        const propsKey = Object.getOwnPropertyNames(elem).find(k => k.includes(`__react${prop_type}$`));
        return propsKey ? elem[propsKey] : null;
    }

    function media_url_matches(image_src, media_url){
        if(typeof image_src !== "string" || typeof media_url !== "string"){
            return false;
        }
        const media_without_extension = media_url.replace(/\.(?:jpe?g|png|webp)$/i, "");
        return image_src.includes(media_url) || image_src.includes(media_without_extension);
    }

    function find_media_details(root, image_src, poster_image){
        if(root == null || typeof root !== "object"){
            return null;
        }

        const queue = [root];
        const visited = new WeakSet();
        const candidates = [];
        const max_nodes = 2000;
        let cursor = 0;

        while(cursor < queue.length && cursor < max_nodes){
            const current = queue[cursor++];
            if(current == null || typeof current !== "object" || visited.has(current)){
                continue;
            }
            visited.add(current);

            if(Array.isArray(current.mediaDetails) && current.mediaDetails.length > 0){
                candidates.push(current.mediaDetails);
            }
            const legacy_media = current.extended_entities?.media;
            if(Array.isArray(legacy_media) && legacy_media.length > 0){
                candidates.push(legacy_media);
            }

            let values;
            try{
                values = Object.values(current);
            }catch(_error){
                continue;
            }
            values.forEach(function(value){
                if(value != null && typeof value === "object"){
                    queue.push(value);
                }
            });
        }

        const matching = candidates.find(function(media_items){
            return media_items.some(function(media){
                const media_url = media?.media_url_https;
                return media_url_matches(image_src, media_url) || poster_image === media_url;
            });
        });
        return matching ?? candidates[0] ?? null;
    }

    //機能動作用のトークンを設定
    document.addEventListener('opd_send_media_info_init', (e)=>{
        const detail = JSON.parse(e.detail);
        opd_send_media_info_token = detail.token;
    }, true);
})();