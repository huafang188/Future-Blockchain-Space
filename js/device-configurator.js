(function () {
    function t(key) {
        var lang = localStorage.getItem('fbs_lang') || 'zh-CN';
        var dict = window.i18nData && window.i18nData[lang];
        if (!dict) dict = window.i18nData && window.i18nData['zh-CN'];
        return (dict && dict[key]) || key;
    }

        var scene, camera, renderer, controls;
        var serverGroup, doorPivot, gpuDrawerGroup, backCableGroup, sidePanelsGroup, topSwitchGroup;
        var fans = [];
        var statusLeds = [];
        var dataStreams = [];
        var hotspotElements = [];
        var hotspotAnchors = [];
        var wireframes = [];
        var xrayOrigMaterials = new Map();
        var initialized = false;

        // 25 个精准预算档位完整数据（严格对应《配置表.xlsx》）
        var SERVER_CONFIGS = [
    {
        "budget": "$1,500",
        "gpu": "1× NVIDIA RTX 4060 Ti 16GB",
        "cpu": "AMD Ryzen 5 7600",
        "boardCase": "ASUS PRIME B650M-A + 4U 工控机箱",
        "ram": "64GB (2×32GB) DDR5-5600",
        "network": "板载 2.5GbE 网口",
        "storage": "1× 1TB Samsung 990 PRO NVMe",
        "powerCooling": "850W Gold 电源 + 单塔风冷",
        "flops": "353 TFLOPS (FP8)",
        "income": "$2.5 - $3.5",
        "powerMonth": "~180 度",
        "payback": "17 - 26 个月",
        "archetype": "workstation_compact",
        "formLabel": "4U 单卡风冷",
        "baseFlopsNum": 0.353,
        "basePowerKw": 0.25,
        "price": 1500
    },
    {
        "budget": "$2,500",
        "gpu": "1× NVIDIA RTX 3090 24GB (官翻)",
        "cpu": "AMD Ryzen 9 7900X",
        "boardCase": "ASUS ProArt B650-Creator + 4U 工控机箱",
        "ram": "128GB (4×32GB) DDR5-5200",
        "network": "板载 2.5GbE + 10GbE 网卡",
        "storage": "1× 2TB Samsung 990 PRO NVMe",
        "powerCooling": "1000W Gold 电源 + 双塔风冷",
        "flops": "285 TFLOPS (FP16)",
        "income": "$4.0 - $5.5",
        "powerMonth": "~340 度",
        "payback": "19 - 29 个月",
        "archetype": "workstation_compact",
        "formLabel": "4U 双塔风冷",
        "baseFlopsNum": 0.285,
        "basePowerKw": 0.47,
        "price": 2500
    },
    {
        "budget": "$3,800",
        "gpu": "1× NVIDIA RTX 4090 24GB",
        "cpu": "Intel Core i9-14900K",
        "boardCase": "ASUS ProArt Z790-Creator + 4U 工控机箱",
        "ram": "128GB (4×32GB) DDR5-5600",
        "network": "板载 10GbE + 2.5GbE 双网口",
        "storage": "1× 1TB + 1× 4TB Samsung 990 PRO",
        "powerCooling": "1200W Platinum 电源 + 360水冷",
        "flops": "1.32 PFLOPS (FP8)",
        "income": "$7.0 - $9.5",
        "powerMonth": "~430 度",
        "payback": "16 - 23 个月",
        "archetype": "workstation_aio",
        "formLabel": "4U 360水冷",
        "baseFlopsNum": 1.32,
        "basePowerKw": 0.6,
        "price": 3800
    },
    {
        "budget": "$5,500",
        "gpu": "1× NVIDIA RTX 5090 32GB",
        "cpu": "AMD Ryzen Threadripper 7960X",
        "boardCase": "ASUS Pro WS TRX50-SAGE + 4U 机箱",
        "ram": "128GB (4×32GB) DDR5-5600 ECC",
        "network": "双口 10GbE 网卡",
        "storage": "1× 1TB + 2× 4TB WD_BLACK SN850X",
        "powerCooling": "1500W Platinum 电源 + 4U 风冷",
        "flops": "3.35 PFLOPS (FP4)",
        "income": "$11 - $15",
        "powerMonth": "~540 度",
        "payback": "14 - 20 个月",
        "archetype": "workstation_aio",
        "formLabel": "4U 旗舰单卡",
        "baseFlopsNum": 3.35,
        "basePowerKw": 0.75,
        "price": 5500
    },
    {
        "budget": "$7,500",
        "gpu": "2× NVIDIA RTX 4090 24GB",
        "cpu": "1× AMD EPYC 9124",
        "boardCase": "Supermicro H13SSL-N + 4U 机架式机箱",
        "ram": "256GB (8×32GB) DDR5-4800 ECC",
        "network": "2× Intel X710-DA2 10GbE SFP+",
        "storage": "1× 960GB + 1× 3.84TB Micron 7450 PRO",
        "powerCooling": "2000W Platinum 冗余电源 + 4U 风冷",
        "flops": "2.64 PFLOPS (FP8)",
        "income": "$14 - $19",
        "powerMonth": "~780 度",
        "payback": "15 - 22 个月",
        "archetype": "rack4u_air",
        "formLabel": "4U 双卡机架",
        "baseFlopsNum": 2.64,
        "basePowerKw": 1.08,
        "price": 7500
    },
    {
        "budget": "$10,000",
        "gpu": "2× NVIDIA RTX 5090 32GB",
        "cpu": "1× AMD EPYC 9254",
        "boardCase": "Supermicro H13SSL-NT + 4U 机架式机箱",
        "ram": "256GB (8×32GB) DDR5-4800 ECC",
        "network": "双口 25GbE SFP28 网卡",
        "storage": "1× 960GB + 2× 3.84TB Micron 7450 PRO",
        "powerCooling": "2000W Platinum 冗余电源 + 4U 风冷",
        "flops": "6.70 PFLOPS (FP4)",
        "income": "$22 - $29",
        "powerMonth": "~980 度",
        "payback": "13 - 18 个月",
        "archetype": "rack4u_air",
        "formLabel": "4U 25G双卡",
        "baseFlopsNum": 6.7,
        "basePowerKw": 1.36,
        "price": 10000
    },
    {
        "budget": "$14,000",
        "gpu": "4× NVIDIA RTX 4090 24GB (涡轮版)",
        "cpu": "1× AMD EPYC 9354P",
        "boardCase": "Supermicro AS-4125GS-TNRT (4U准系统)",
        "ram": "512GB (16×32GB) DDR5-4800 ECC",
        "network": "2× Mellanox ConnectX-6 Lx 25GbE",
        "storage": "2× 960GB + 2× 3.84TB Samsung PM9A3",
        "powerCooling": "2× 2000W 钛金冗余电源 + 暴力风扇墙",
        "flops": "5.28 PFLOPS (FP8)",
        "income": "$28 - $38",
        "powerMonth": "~1,450 度",
        "payback": "14 - 20 个月",
        "archetype": "rack4u_air",
        "formLabel": "4U 四涡轮卡",
        "baseFlopsNum": 5.28,
        "basePowerKw": 2.01,
        "price": 14000
    },
    {
        "budget": "$18,000",
        "gpu": "4× NVIDIA RTX 5090 32GB (涡轮版)",
        "cpu": "2× Intel Xeon Silver 4410Y",
        "boardCase": "Supermicro SYS-421GE-TNRT (4U准系统)",
        "ram": "512GB (16×32GB) DDR5-4800 ECC",
        "network": "2× Mellanox ConnectX-6 Lx 25GbE",
        "storage": "2× 1.92TB + 2× 7.68TB Samsung PM9A3",
        "powerCooling": "4× 2000W 钛金冗余电源 + 暴力风扇墙",
        "flops": "13.4 PFLOPS (FP4)",
        "income": "$44 - $58",
        "powerMonth": "~1,850 度",
        "payback": "12 - 16 个月",
        "archetype": "rack4u_air",
        "formLabel": "4U 双路四卡",
        "baseFlopsNum": 13.4,
        "basePowerKw": 2.57,
        "price": 18000
    },
    {
        "budget": "$25,000",
        "gpu": "2× NVIDIA L40S 48GB",
        "cpu": "2× Intel Xeon Gold 6426Y",
        "boardCase": "Dell PowerEdge R760xa (2U准系统)",
        "ram": "512GB (16×32GB) DDR5-4800 ECC",
        "network": "2× Broadcom 25GbE + 1× 100GbE",
        "storage": "2× 1.92TB + 4× 3.84TB Dell Enterprise NVMe",
        "powerCooling": "2× 2800W 钛金冗余电源 + 2U 高风压散热",
        "flops": "2.93 PFLOPS (FP8)",
        "income": "$32 - $42",
        "powerMonth": "~750 度",
        "payback": "21 - 28 个月",
        "archetype": "rack2u_nvl",
        "formLabel": "2U 推理节点",
        "baseFlopsNum": 2.93,
        "basePowerKw": 1.04,
        "price": 25000
    },
    {
        "budget": "$32,000",
        "gpu": "8× NVIDIA RTX 4090 24GB (涡轮版)",
        "cpu": "2× AMD EPYC 9354",
        "boardCase": "Gigabyte G493-ZB0 (4U 8卡准系统)",
        "ram": "768GB (24×32GB) DDR5-4800 ECC",
        "network": "2× NVIDIA ConnectX-6 Dx 100GbE",
        "storage": "2× 1.92TB + 4× 7.68TB Micron 7450 PRO",
        "powerCooling": "4× 3000W 钛金冗余电源 + 4U 散热阵列",
        "flops": "10.56 PFLOPS (FP8)",
        "income": "$56 - $75",
        "powerMonth": "~2,850 度",
        "payback": "16 - 23 个月",
        "archetype": "dense_8u_sxm",
        "formLabel": "4U 八卡阵列",
        "baseFlopsNum": 10.56,
        "basePowerKw": 3.96,
        "price": 32000
    },
    {
        "budget": "$40,000",
        "gpu": "4× NVIDIA RTX 6000 Ada 48GB",
        "cpu": "2× AMD EPYC 9354",
        "boardCase": "Supermicro AS-4125GS-TNRT (4U准系统)",
        "ram": "512GB (16×32GB) DDR5-4800 ECC",
        "network": "2× NVIDIA ConnectX-6 Dx 100GbE",
        "storage": "2× 1.92TB + 4× 7.68TB Samsung PM9A3",
        "powerCooling": "4× 2000W 钛金冗余电源 + 高静压风扇墙",
        "flops": "5.82 PFLOPS (FP8)",
        "income": "$55 - $72",
        "powerMonth": "~1,200 度",
        "payback": "20 - 26 个月",
        "archetype": "dense_8u_sxm",
        "formLabel": "4U 四卡 Ada",
        "baseFlopsNum": 5.82,
        "basePowerKw": 1.67,
        "price": 40000
    },
    {
        "budget": "$48,000",
        "gpu": "4× NVIDIA L40S 48GB",
        "cpu": "2× Intel Xeon Gold 6430",
        "boardCase": "Supermicro SYS-421GE-TNRT (4U准系统)",
        "ram": "512GB (16×32GB) DDR5-4800 ECC",
        "network": "2× NVIDIA ConnectX-6 Dx 100GbE",
        "storage": "2× 1.92TB + 4× 7.68TB Samsung PM9A3",
        "powerCooling": "4× 2000W 钛金冗余电源 + 高静压风扇墙",
        "flops": "5.86 PFLOPS (FP8)",
        "income": "$64 - $85",
        "powerMonth": "~1,350 度",
        "payback": "20 - 27 个月",
        "archetype": "dense_8u_sxm",
        "formLabel": "4U 四卡 L40S",
        "baseFlopsNum": 5.86,
        "basePowerKw": 1.88,
        "price": 48000
    },
    {
        "budget": "$60,000",
        "gpu": "4× NVIDIA H100 NVL 94GB (双卡桥接×2)",
        "cpu": "2× AMD EPYC 9454",
        "boardCase": "Dell PowerEdge R760xa (2U准系统)",
        "ram": "1TB (16×64GB) DDR5-4800 ECC",
        "network": "2× NVIDIA ConnectX-7 200GbE",
        "storage": "2× 1.92TB + 4× 7.68TB Solidigm D7-P5520",
        "powerCooling": "2× 2800W 钛金冗余电源 + 2U 专用风道",
        "flops": "15.8 PFLOPS (FP8)",
        "income": "$140 - $180",
        "powerMonth": "~1,550 度",
        "payback": "12 - 15 个月",
        "archetype": "rack2u_nvl",
        "formLabel": "2U H100 NVL",
        "baseFlopsNum": 15.8,
        "basePowerKw": 2.15,
        "price": 60000
    },
    {
        "budget": "$75,000",
        "gpu": "8× NVIDIA RTX 6000 Ada 48GB",
        "cpu": "2× Intel Xeon Gold 6448Y",
        "boardCase": "Supermicro SYS-421GE-TNRT (4U准系统)",
        "ram": "1TB (16×64GB) DDR5-4800 ECC",
        "network": "2× NVIDIA ConnectX-7 200GbE",
        "storage": "2× 1.92TB + 6× 7.68TB Samsung PM9A3",
        "powerCooling": "4× 2000W 钛金冗余电源 + 暴力风扇墙",
        "flops": "11.65 PFLOPS (FP8)",
        "income": "$110 - $145",
        "powerMonth": "~2,150 度",
        "payback": "18 - 24 个月",
        "archetype": "dense_8u_sxm",
        "formLabel": "4U 八卡 Ada",
        "baseFlopsNum": 11.65,
        "basePowerKw": 2.98,
        "price": 75000
    },
    {
        "budget": "$90,000",
        "gpu": "8× NVIDIA L40S 48GB",
        "cpu": "2× AMD EPYC 9554",
        "boardCase": "Dell PowerEdge XE8640 / Supermicro 4U",
        "ram": "1TB (16×64GB) DDR5-4800 ECC",
        "network": "4× NVIDIA ConnectX-7 200GbE",
        "storage": "2× 1.92TB + 8× 7.68TB Micron 7450 PRO",
        "powerCooling": "4× 3000W 钛金冗余电源 + 4U 散热系统",
        "flops": "11.73 PFLOPS (FP8)",
        "income": "$130 - $170",
        "powerMonth": "~2,450 度",
        "payback": "19 - 25 个月",
        "archetype": "dense_8u_sxm",
        "formLabel": "4U 八卡 L40S",
        "baseFlopsNum": 11.73,
        "basePowerKw": 3.4,
        "price": 90000
    },
    {
        "budget": "$115,000",
        "gpu": "4× NVIDIA HGX H100 SXM5 80GB",
        "cpu": "2× Intel Xeon Platinum 8462Y+",
        "boardCase": "Supermicro SYS-421GU-TNXR (4U HGX)",
        "ram": "1TB (16×64GB) DDR5-4800 ECC",
        "network": "4× NVIDIA ConnectX-7 400G IB",
        "storage": "2× 1.92TB + 4× 7.68TB Solidigm D7-P5520",
        "powerCooling": "4× 3000W 钛金冗余电源 + 4U 高风压散热",
        "flops": "15.8 PFLOPS (FP8)",
        "income": "$180 - $230",
        "powerMonth": "~2,350 度",
        "payback": "17 - 22 个月",
        "archetype": "dense_8u_sxm",
        "formLabel": "4U SXM5 四卡",
        "baseFlopsNum": 15.8,
        "basePowerKw": 3.26,
        "price": 115000
    },
    {
        "budget": "$145,000",
        "gpu": "8× NVIDIA H100 PCIe 80GB",
        "cpu": "2× AMD EPYC 9554",
        "boardCase": "Supermicro AS-8125GS-TNHR (8U准系统)",
        "ram": "1.5TB (24×64GB) DDR5-4800 ECC",
        "network": "4× NVIDIA ConnectX-7 400G + 1× BF-3",
        "storage": "2× 1.92TB + 8× 7.68TB Solidigm D7-P5520",
        "powerCooling": "6× 3000W 钛金冗余电源 + 8U 风扇阵列",
        "flops": "24.0 PFLOPS (FP8)",
        "income": "$260 - $330",
        "powerMonth": "~2,750 度",
        "payback": "15 - 19 个月",
        "archetype": "dense_8u_sxm",
        "formLabel": "8U 八卡 H100",
        "baseFlopsNum": 24.0,
        "basePowerKw": 3.82,
        "price": 145000
    },
    {
        "budget": "$180,000",
        "gpu": "8× NVIDIA H100 NVL 94GB",
        "cpu": "2× Intel Xeon Platinum 8480+",
        "boardCase": "Dell PowerEdge XE9680 (6U准系统)",
        "ram": "1.5TB (24×64GB) DDR5-4800 ECC",
        "network": "4× NVIDIA ConnectX-7 400G + 1× BF-3",
        "storage": "2× 1.92TB + 8× 7.68TB Micron 9400 PRO",
        "powerCooling": "6× 2800W 钛金冗余电源 + 6U 散热系统",
        "flops": "31.6 PFLOPS (FP8)",
        "income": "$300 - $380",
        "powerMonth": "~3,100 度",
        "payback": "16 - 21 个月",
        "archetype": "dense_8u_sxm",
        "formLabel": "6U XE9680",
        "baseFlopsNum": 31.6,
        "basePowerKw": 4.3,
        "price": 180000
    },
    {
        "budget": "$220,000",
        "gpu": "8× AMD Instinct MI300X 192GB OAM",
        "cpu": "2× AMD EPYC 9654",
        "boardCase": "Supermicro AS-8125GS-TNMR2 (8U准系统)",
        "ram": "2TB (32×64GB) DDR5-4800 ECC",
        "network": "8× NVIDIA ConnectX-7 400G RoCE",
        "storage": "2× 3.84TB + 8× 7.68TB Samsung PM1743",
        "powerCooling": "6× 3000W 钛金冗余电源 + 8U 散热阵列",
        "flops": "20.8 PFLOPS (FP8)",
        "income": "$340 - $420",
        "powerMonth": "~4,650 度",
        "payback": "18 - 23 个月",
        "archetype": "dense_8u_sxm",
        "formLabel": "8U MI300X",
        "baseFlopsNum": 20.8,
        "basePowerKw": 6.45,
        "price": 220000
    },
    {
        "budget": "$270,000",
        "gpu": "8× NVIDIA HGX H100 SXM5 80GB",
        "cpu": "2× Intel Xeon Platinum 8480+",
        "boardCase": "HPE Cray XD670 / Supermicro 8U HGX",
        "ram": "2TB (32×64GB) DDR5-4800 ECC",
        "network": "8× NVIDIA ConnectX-7 400G IB + 2× 200G",
        "storage": "2× 3.84TB + 8× 7.68TB Micron 9400 PRO",
        "powerCooling": "6× 3000W 钛金冗余电源 + 8U 暴力风扇墙",
        "flops": "31.6 PFLOPS (FP8)",
        "income": "$380 - $480",
        "powerMonth": "~4,500 度",
        "payback": "19 - 25 个月",
        "archetype": "dense_8u_sxm",
        "formLabel": "8U HGX H100",
        "baseFlopsNum": 31.6,
        "basePowerKw": 6.25,
        "price": 270000
    },
    {
        "budget": "$340,000",
        "gpu": "8× NVIDIA HGX H200 SXM5 141GB",
        "cpu": "2× Intel Xeon Platinum 8592+",
        "boardCase": "Supermicro SYS-821GE-TNHR (8U HGX)",
        "ram": "2TB (32×64GB) DDR5-5600 ECC",
        "network": "8× NVIDIA ConnectX-7 400G IB + 2× 200G",
        "storage": "2× 3.84TB + 8× 15.36TB Micron 9400 PRO",
        "powerCooling": "6× 3000W 钛金冗余电源 + 8U 风冷模组",
        "flops": "31.6 PFLOPS (FP8)",
        "income": "$480 - $600",
        "powerMonth": "~4,600 度",
        "payback": "19 - 24 个月",
        "archetype": "dense_8u_sxm",
        "formLabel": "8U HGX H200",
        "baseFlopsNum": 31.6,
        "basePowerKw": 6.38,
        "price": 340000
    },
    {
        "budget": "$400,000",
        "gpu": "8× NVIDIA HGX H200 SXM5 141GB (液冷)",
        "cpu": "2× AMD EPYC 9654",
        "boardCase": "Supermicro SYS-821GE-TNHR-LCC (8U)",
        "ram": "2TB (32×64GB) DDR5-5600 ECC",
        "network": "8× NVIDIA ConnectX-7 400G IB + 2× BF-3",
        "storage": "2× 3.84TB + 8× 15.36TB Solidigm D7-P5520",
        "powerCooling": "6× 3000W 钛金电源 + 冷板式液冷模组",
        "flops": "31.6 PFLOPS (FP8)",
        "income": "$500 - $630",
        "powerMonth": "~4,300 度",
        "payback": "22 - 28 个月",
        "archetype": "liquid_coldplate",
        "formLabel": "8U 液冷 H200",
        "baseFlopsNum": 31.6,
        "basePowerKw": 5.97,
        "price": 400000
    },
    {
        "budget": "$520,000",
        "gpu": "8× NVIDIA HGX B200 SXM 180GB",
        "cpu": "2× AMD EPYC 9755",
        "boardCase": "Dell PowerEdge XE9680L / Supermicro 4U液冷",
        "ram": "2TB (32×64GB) DDR5-6400 ECC",
        "network": "8× NVIDIA ConnectX-7 400G + 2× BF-3",
        "storage": "2× 3.84TB + 8× 15.36TB PCIe 5.0 NVMe",
        "powerCooling": "6× 3000W 钛金电源 + 全覆盖冷板液冷",
        "flops": "72.0 PFLOPS (FP8) / 144 (FP4)",
        "income": "$720 - $900",
        "powerMonth": "~6,200 度",
        "payback": "20 - 25 个月",
        "archetype": "liquid_coldplate",
        "formLabel": "液冷 HGX B200",
        "baseFlopsNum": 72.0,
        "basePowerKw": 8.61,
        "price": 520000
    },
    {
        "budget": "$750,000",
        "gpu": "16× NVIDIA HGX H200 SXM5 (双机集群)",
        "cpu": "4× Intel Xeon Platinum 8592+",
        "boardCase": "48U 机柜 + 2× Supermicro 8U HGX 准系统",
        "ram": "4TB (64×64GB) DDR5-5600 ECC",
        "network": "16× ConnectX-7 400G + 1× QM9700 交换机",
        "storage": "16× 15.36TB Micron 9400 PRO (245TB)",
        "powerCooling": "60kW 机柜母线排 + 机柜级液冷 CDU",
        "flops": "63.2 PFLOPS (FP8)",
        "income": "$1,000 - $1,250",
        "powerMonth": "~9,200 度",
        "payback": "20 - 26 个月",
        "archetype": "cluster_48u",
        "formLabel": "48U H200 集群",
        "baseFlopsNum": 63.2,
        "basePowerKw": 12.78,
        "price": 750000
    },
    {
        "budget": "$1,000,000",
        "gpu": "16× NVIDIA HGX B200 SXM (双机集群)",
        "cpu": "4× AMD EPYC 9755",
        "boardCase": "48U 超算机柜 + 2× 8U HGX B200 准系统",
        "ram": "4TB (64×64GB) DDR5-6400 ECC",
        "network": "16× ConnectX-7/8 400G/800G + QM9700 交换机",
        "storage": "24× 15.36TB PCIe 5.0 NVMe (368TB)",
        "powerCooling": "120kW 机柜母线排 + 内置 CDU 全液冷系统",
        "flops": "144 PFLOPS (FP8) / 288 (FP4)",
        "income": "$1,500 - $1,900",
        "powerMonth": "~13,000 度",
        "payback": "18 - 23 个月",
        "archetype": "cluster_48u",
        "formLabel": "48U B200 超算柜",
        "baseFlopsNum": 144.0,
        "basePowerKw": 18.05,
        "price": 1000000
    }
];

        // 交互状态变量
        var state = {
            selectedIndex: 0,
            doorOpen: false,
            exploded: false,
            xray: false,
            autoRotate: true,
            load: 0.75, // 0.1 ~ 1.0
            doorAngle: 0,
            explodeProgress: 0,
            cameraAnimating: false,
            targetCamPos: new THREE.Vector3(3.4, 2.2, 4.6),
            targetLookAt: new THREE.Vector3(0, 1.85, 0)
        };

        // 形态视觉规格参数映射（让不同档位呈现出显著不同的比例、颜色风格与内部结构）
        var ARCHETYPE_SPECS = {
            workstation_compact: {
                rackW: 1.02, rackH: 1.95, rackD: 1.15,
                frameColor: 0x24193d, accentColor: 0xc084fc, secondaryColor: 0x38bdf8,
                gpuCount: 1, fanCols: 2, fanRows: 1, hasLiquid: false, isCluster: false,
                hotspotScaleY: 0.56,
                hotspots: [
                    { id: 'gpu', badge: 'WORKSTATION GPU', title: '单卡桌面/工作站算力卡', specs: [{ k: '显存架构', v: 'GDDR6/6X' }, { k: '机箱形态', v: '紧凑 4U' }, { k: '适用场景', v: '本地推理/微调' }, { k: '散热方案', v: '单/双塔风冷' }] },
                    { id: 'fan', badge: 'AIR COOLING', title: '塔式风冷与前置进风模组', specs: [{ k: '风道结构', v: '前吸后排' }, { k: '噪音控制', v: '低噪办公级' }, { k: '供电规格', v: '80Plus Gold' }, { k: '运维方式', v: '单机独立' }] },
                    { id: 'network', badge: 'LAN / NIC', title: '高速有线网络接口', specs: [{ k: '网口速率', v: '2.5G / 10GbE' }, { k: '总线通道', v: 'PCIe 4.0/5.0' }, { k: '部署方式', v: '单节点直连' }, { k: '管理接口', v: '主板原生' }] },
                    { id: 'power', badge: 'PSU MODULE', title: '高能效 ATX/工作站电源', specs: [{ k: '能效等级', v: '80Plus Gold' }, { k: '内存规格', v: 'DDR5 双/四通道' }, { k: '存储接口', v: 'PCIe Gen4/5 NVMe' }, { k: '维护便利', v: '侧板快拆' }] }
                ]
            },
            workstation_aio: {
                rackW: 1.06, rackH: 2.15, rackD: 1.22,
                frameColor: 0x2a184a, accentColor: 0xe879f9, secondaryColor: 0x38bdf8,
                gpuCount: 1, fanCols: 3, fanRows: 1, hasLiquid: true, isCluster: false,
                hotspotScaleY: 0.62,
                hotspots: [
                    { id: 'gpu', badge: 'FLAGSHIP CARD', title: '旗舰单卡算力核心', specs: [{ k: '显存带宽', v: '高带宽 GDDR7/6X' }, { k: '平台定位', v: '工作站/Threadripper' }, { k: '张量引擎', v: 'FP8 / FP4 加速' }, { k: '冷排支持', v: '360 一体水冷' }] },
                    { id: 'fan', badge: 'AIO LIQUID', title: '360 水冷排与增压风扇', specs: [{ k: '散热冷排', v: '360mm 紫光冷排' }, { k: '风扇阵列', v: '高风量 PWM' }, { k: '温控策略', v: '负载动态调速' }, { k: '机箱风道', v: '贯通式散热' }] },
                    { id: 'network', badge: 'HIGH-SPEED NIC', title: '10GbE 高速网络模块', specs: [{ k: '网络带宽', v: '10GbE 双口/板载' }, { k: '数据吞吐', v: '高速素材/权重加载' }, { k: '协议支持', v: 'TCP/RDMA' }, { k: '扩展插槽', v: 'PCIe 5.0 x16' }] },
                    { id: 'power', badge: 'PLATINUM PSU', title: '白金级高功率电源单元', specs: [{ k: '能效认证', v: '80Plus Platinum' }, { k: 'ECC 保护', v: '支持 ECC 内存' }, { k: 'NVMe 存储', v: '多盘高速阵列' }, { k: '稳定性', v: '7×24 持续运行' }] }
                ]
            },
            rack2u_nvl: {
                rackW: 1.22, rackH: 1.55, rackD: 1.32,
                frameColor: 0x1b1230, accentColor: 0x38bdf8, secondaryColor: 0xa855f7,
                gpuCount: 2, fanCols: 4, fanRows: 1, hasLiquid: false, isCluster: false,
                hotspotScaleY: 0.44,
                hotspots: [
                    { id: 'gpu', badge: '2U NVL / L40S', title: '2U 高密度双卡/NVL 算力层', specs: [{ k: '机架高度', v: '扁平 2U 机架' }, { k: '加速卡型', v: 'L40S / H100 NVL' }, { k: '互连桥接', v: 'NVLink 双卡桥接' }, { k: '推理吞吐', v: '高并发大模型推理' }] },
                    { id: 'fan', badge: '2U DUCT FAN', title: '2U 高风压导向风扇墙', specs: [{ k: '风道设计', v: '紧凑 2U 定向风道' }, { k: '风扇排布', v: '4× 高转速模组' }, { k: '电源冗余', v: '2800W 钛金冗余' }, { k: '机架密度', v: '高密度机柜适配' }] },
                    { id: 'network', badge: '100G / 200G NIC', title: '高速集群与存储网络', specs: [{ k: '网卡速率', v: '100GbE / 200GbE' }, { k: '智能卸载', v: 'ConnectX-7 / 25G' }, { k: '存储阵列', v: '企业级 NVMe 闪存' }, { k: '管理带外', v: 'iDRAC / BMC 管控' }] },
                    { id: 'power', badge: 'REDUNDANT PSU', title: '2+2 钛金冗余供电模组', specs: [{ k: '供电规格', v: '2800W 钛金级' }, { k: '内存容量', v: '512GB ~ 1TB DDR5' }, { k: '高可用性', v: '支持热插拔冗余' }, { k: '能效表现', v: '高转换效率' }] }
                ]
            },
            dense_8u_sxm: {
                rackW: 1.26, rackH: 3.35, rackD: 1.36,
                frameColor: 0x1e1533, accentColor: 0xc084fc, secondaryColor: 0x38bdf8,
                gpuCount: 8, fanCols: 3, fanRows: 2, hasLiquid: false, isCluster: false,
                hotspotScaleY: 0.94,
                hotspots: [
                    { id: 'gpu', badge: 'HGX / SXM / MI300X', title: '高密度多卡/HGX 算力刀片阵列', specs: [{ k: '算力规模', v: '4~8× 旗舰加速卡' }, { k: '互连总线', v: 'NVSwitch / OAM 高速总线' }, { k: '显存类型', v: 'HBM3 / HBM3e / GDDR6' }, { k: '训练能力', v: '大模型预训练/微调' }] },
                    { id: 'fan', badge: 'THERMAL ARRAY', title: '多级高静压冗余风扇墙', specs: [{ k: '风扇矩阵', v: '6× 高风压风扇' }, { k: '热插拔支持', v: 'N+1 冗余热插拔' }, { k: '风压等级', v: '穿透高密散热鳍片' }, { k: '实时调速', v: 'PWM 温控联动' }] },
                    { id: 'network', badge: '400G IB / RoCE', title: '400G InfiniBand / DPU 互连', specs: [{ k: '高速网络', v: '400Gbps NDR / RoCE' }, { k: '数据处理器', v: 'BlueField-3 DPU 支持' }, { k: '集群扩展', v: '多节点低延迟互联' }, { k: '存储吞吐', v: '企业级 NVMe 池' }] },
                    { id: 'power', badge: 'TITANIUM PSU', title: '多路 3000W 钛金冗余电源', specs: [{ k: '电源配置', v: '4~6× 钛金冗余电源' }, { k: '内存池化', v: '768GB ~ 2TB DDR5 ECC' }, { k: '可靠性', v: '企业数据中心级' }, { k: '指示监控', v: '实时功耗遥测' }] }
                ]
            },
            liquid_coldplate: {
                rackW: 1.28, rackH: 3.45, rackD: 1.38,
                frameColor: 0x16102b, accentColor: 0x22d3ee, secondaryColor: 0xe879f9,
                gpuCount: 8, fanCols: 3, fanRows: 2, hasLiquid: true, isCluster: false,
                hotspotScaleY: 0.97,
                hotspots: [
                    { id: 'gpu', badge: 'DIRECT LIQUID', title: '冷板直触液冷 HGX H200 / B200', specs: [{ k: '液冷架构', v: '冷板直触 (Direct-to-Chip)' }, { k: '算力核心', v: '8× H200 / B200 SXM' }, { k: '张量精度', v: 'FP8 / FP4 超算引擎' }, { k: '均温表现', v: '核心温差更低更稳' }] },
                    { id: 'fan', badge: 'LIQUID MANIFOLD', title: '青紫双色液冷分流管路与辅扇', specs: [{ k: '冷却管路', v: '冷板分流歧管 + 快接头' }, { k: '辅助风冷', v: '低噪辅助散热阵列' }, { k: '防漏设计', v: '高密封工业级快插' }, { k: '热密度', v: '支撑超高功耗算力' }] },
                    { id: 'network', badge: '400G + BF-3 DPU', title: '400G InfiniBand + BlueField-3', specs: [{ k: '网络带宽', v: '8× 400G + DPU 卸载' }, { k: '存储介质', v: 'PCIe 5.0 企业级 NVMe' }, { k: '机密计算', v: '硬件级安全隔离' }, { k: '超算互联', v: '高带宽无阻塞通信' }] },
                    { id: 'power', badge: 'HIGH-DENSITY PSU', title: '6× 3000W 钛金供电与液冷接口', specs: [{ k: '供电阵列', v: '6× 3000W 钛金电源' }, { k: '内存规格', v: '2TB DDR5-5600/6400 ECC' }, { k: '能效优势', v: '降低机房空调制冷能耗' }, { k: '运维监控', v: '液冷压力与温度监控' }] }
                ]
            },
            cluster_48u: {
                rackW: 1.44, rackH: 4.15, rackD: 1.54,
                frameColor: 0x130b26, accentColor: 0x38bdf8, secondaryColor: 0xd946ef,
                gpuCount: 16, fanCols: 4, fanRows: 2, hasLiquid: true, isCluster: true,
                hotspotScaleY: 1.17,
                hotspots: [
                    { id: 'gpu', badge: '16× SXM CLUSTER', title: '48U 双机 16× HGX 算力集群', specs: [{ k: '集群规模', v: '16× H200 / B200 SXM' }, { k: 'CPU 算力', v: '4× EPYC / 18× Grace' }, { k: '总显存池', v: 'TB 级 HBM3e 显存' }, { k: '适用负载', v: '千亿/万亿参数大模型' }] },
                    { id: 'fan', badge: 'CDU + FAN WALL', title: '机柜级 CDU 全液冷与高密散热', specs: [{ k: '冷却系统', v: '内置 CDU 液冷分配单元' }, { k: '循环管路', v: '上下双路液冷主干管' }, { k: '散热能力', v: '60kW ~ 120kW 机柜级' }, { k: 'PUE 水平', v: '超算数据中心级能效' }] },
                    { id: 'network', badge: 'QM9700 IB FABRIC', title: '400G/800G 网卡 + QM9700 交换机', specs: [{ k: '交换核心', v: 'NVIDIA Quantum-2 QM9700' }, { k: '高速互联', v: '16× 400G/800G 链路' }, { k: '存储容量', v: '245TB ~ 368TB NVMe' }, { k: '集群拓扑', v: '无阻塞高吞吐超算网' }] },
                    { id: 'power', badge: 'BUSBAR 60-120KW', title: '48U 机柜高压母线排与 CDU', specs: [{ k: '机柜供电', v: '60kW / 120kW 母线排' }, { k: '机柜规格', v: '48U 超算标准机柜' }, { k: '内存规模', v: '4TB 高速 ECC 内存' }, { k: '交付形态', v: '整柜级超算集群交付' }] }
                ]
            }
        };

        /**
         * 根据屏幕宽高比动态计算适配器视角预设（竖屏自动拉远相机距离，避免上下UI遮挡机柜）
         */
        function getCameraPreset(viewKey) {
            const isPortrait = window.innerWidth < window.innerHeight;
            const aspect = window.innerWidth / Math.max(window.innerHeight, 1);
            const cfg = SERVER_CONFIGS[state.selectedIndex] || SERVER_CONFIGS[0];
            const spec = ARCHETYPE_SPECS[cfg.archetype] || ARCHETYPE_SPECS.workstation_compact;
            const sizeScale = Math.max(0.75, spec.rackH / 3.55);
            const distScale = (isPortrait ? Math.min(1.68, Math.max(1.28, 0.82 / aspect)) : 1.0) * sizeScale;
            const centerY = spec.rackH * 0.52;

            const basePresets = {
                front: {
                    pos: new THREE.Vector3(3.2 * distScale, centerY + (isPortrait ? 0.6 : 0.3), 4.5 * distScale),
                    target: new THREE.Vector3(0, centerY + (isPortrait ? 0.35 : 0.15), 0)
                },
                gpu: {
                    pos: new THREE.Vector3(1.1 * distScale, centerY + 0.35, 2.35 * distScale),
                    target: new THREE.Vector3(0, centerY + 0.2, 0.2)
                },
                back: {
                    pos: new THREE.Vector3(-2.8 * distScale, centerY + 0.15, -4.1 * distScale),
                    target: new THREE.Vector3(0, centerY - 0.05, 0)
                },
                top: {
                    pos: new THREE.Vector3(0.1, spec.rackH * 1.45 * (isPortrait ? 1.25 : 1.0), 2.4 * distScale),
                    target: new THREE.Vector3(0, centerY - 0.1, 0)
                }
            };
            return basePresets[viewKey] || basePresets.front;
        }

        // 动态热点数据（随当前所选配置档位同步更新硬件参数与 3D 锚点高度）
        var hardwareHotspots = [];

        function rebuildHotspotData() {
            const cfg = SERVER_CONFIGS[state.selectedIndex] || SERVER_CONFIGS[0];
            const spec = ARCHETYPE_SPECS[cfg.archetype] || ARCHETYPE_SPECS.workstation_compact;
            const h = spec.rackH;
            const d = spec.rackD;

            hardwareHotspots = [
                {
                    id: 'gpu',
                    label: '1',
                    badge: spec.hotspots[0].badge,
                    title: `${cfg.gpu} (${cfg.budget})`,
                    desc: `${cfg.boardCase} · 算力 ${cfg.flops} · 预估日收益 ${cfg.income} · 回本 ${cfg.payback}。`,
                    specs: [
                        { k: '算力输出', v: cfg.flops },
                        { k: '预估日收益', v: cfg.income },
                        { k: '月耗电量', v: cfg.powerMonth },
                        { k: '预估回本', v: cfg.payback }
                    ],
                    localPos: new THREE.Vector3(0, h * 0.62, d * 0.42)
                },
                {
                    id: 'fan',
                    label: '2',
                    badge: spec.hotspots[1].badge,
                    title: cfg.powerCooling,
                    desc: `针对 ${cfg.formLabel} 定制的散热与供电方案，当前负载下预计月耗电 ${cfg.powerMonth}。`,
                    specs: spec.hotspots[1].specs,
                    localPos: new THREE.Vector3(-spec.rackW * 0.28, h * 0.45, d * 0.38)
                },
                {
                    id: 'network',
                    label: '3',
                    badge: spec.hotspots[2].badge,
                    title: cfg.network,
                    desc: `配备 ${cfg.ram} 与 ${cfg.storage}，保障模型权重读写与节点高速通信。`,
                    specs: [
                        { k: '网络接口', v: cfg.network },
                        { k: '系统内存', v: cfg.ram },
                        { k: '高速存储', v: cfg.storage },
                        { k: '主控 CPU', v: cfg.cpu }
                    ],
                    localPos: new THREE.Vector3(spec.rackW * 0.2, h * 0.66, -d * 0.46)
                },
                {
                    id: 'power',
                    label: '4',
                    badge: spec.hotspots[3].badge,
                    title: `${cfg.budget} 档位 · ${cfg.formLabel}`,
                    desc: `母板/机箱：${cfg.boardCase}；供电与散热：${cfg.powerCooling}。`,
                    specs: spec.hotspots[3].specs,
                    localPos: new THREE.Vector3(0, h * 0.2, -d * 0.36)
                }
            ];
        }

        /**
         * 程序化生成机柜侧板神经网络拓扑纹理（CanvasTexture）
         */
        function createNeuralSideTexture(accentHex = '#a855f7', secondaryHex = '#38bdf8') {
            const canvas = document.createElement('canvas');
            canvas.width = 512;
            canvas.height = 1024;
            const ctx = canvas.getContext('2d');

            const grad = ctx.createLinearGradient(0, 0, 0, 1024);
            grad.addColorStop(0, '#130926');
            grad.addColorStop(0.5, '#1d0e3a');
            grad.addColorStop(1, '#0e061c');
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, 512, 1024);

            ctx.strokeStyle = 'rgba(139, 92, 246, 0.14)';
            ctx.lineWidth = 1;
            for (let x = 0; x <= 512; x += 32) {
                ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 1024); ctx.stroke();
            }
            for (let y = 0; y <= 1024; y += 32) {
                ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y); ctx.stroke();
            }

            const drawNetwork = (centerY) => {
                const layers = [
                    [{x: 110, y: centerY - 70}, {x: 110, y: centerY}, {x: 110, y: centerY + 70}],
                    [{x: 256, y: centerY - 105}, {x: 256, y: centerY - 35}, {x: 256, y: centerY + 35}, {x: 256, y: centerY + 105}],
                    [{x: 402, y: centerY - 60}, {x: 402, y: centerY + 60}]
                ];

                for (let l = 0; l < layers.length - 1; l++) {
                    layers[l].forEach(n1 => {
                        layers[l + 1].forEach(n2 => {
                            const lineGrad = ctx.createLinearGradient(n1.x, n1.y, n2.x, n2.y);
                            lineGrad.addColorStop(0, accentHex);
                            lineGrad.addColorStop(1, secondaryHex);
                            ctx.strokeStyle = lineGrad;
                            ctx.lineWidth = 2.2;
                            ctx.beginPath();
                            ctx.moveTo(n1.x, n1.y);
                            ctx.lineTo(n2.x, n2.y);
                            ctx.stroke();
                        });
                    });
                }

                layers.forEach(layer => {
                    layer.forEach(node => {
                        ctx.beginPath();
                        ctx.arc(node.x, node.y, 11, 0, Math.PI * 2);
                        ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
                        ctx.fill();

                        ctx.beginPath();
                        ctx.arc(node.x, node.y, 5.5, 0, Math.PI * 2);
                        ctx.fillStyle = '#e0f2fe';
                        ctx.fill();
                        ctx.lineWidth = 2;
                        ctx.strokeStyle = accentHex;
                        ctx.stroke();
                    });
                });
            };

            drawNetwork(260);
            drawNetwork(760);

            ctx.strokeStyle = secondaryHex;
            ctx.lineWidth = 2.5;
            ctx.strokeRect(96, 462, 320, 100);
            ctx.fillStyle = 'rgba(15, 8, 32, 0.85)';
            ctx.fillRect(98, 464, 316, 96);

            ctx.fillStyle = secondaryHex;
            ctx.font = 'bold 26px Inter, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('AI ACCELERATOR', 256, 508);

            ctx.fillStyle = accentHex;
            ctx.font = '600 16px Inter, sans-serif';
            ctx.fillText('NEURAL COMPUTE CLUSTER', 256, 538);

            const tex = new THREE.CanvasTexture(canvas);
            tex.anisotropy = 4;
            return tex;
        }

        /**
         * 程序化生成前门细密蜂窝网孔纹理
         */
        function createMeshDoorTexture() {
            const canvas = document.createElement('canvas');
            canvas.width = 128;
            canvas.height = 128;
            const ctx = canvas.getContext('2d');

            ctx.fillStyle = 'rgba(18, 10, 38, 0.45)';
            ctx.fillRect(0, 0, 128, 128);

            ctx.fillStyle = 'rgba(5, 2, 12, 0.85)';
            for (let y = 0; y < 128; y += 8) {
                for (let x = 0; x < 128; x += 8) {
                    const offset = (y / 8) % 2 === 0 ? 0 : 4;
                    ctx.beginPath();
                    ctx.arc(x + offset, y, 2.3, 0, Math.PI * 2);
                    ctx.fill();
                }
            }

            const tex = new THREE.CanvasTexture(canvas);
            tex.wrapS = THREE.RepeatWrapping;
            tex.wrapT = THREE.RepeatWrapping;
            tex.repeat.set(16, 36);
            return tex;
        }

        /**
         * 初始化 Three.js 场景、灯光、模型与控制器
         */
        function init() {
            const container = document.getElementById('canvas-container');

            scene = new THREE.Scene();
            scene.background = new THREE.Color(0x090414);
            scene.fog = new THREE.FogExp2(0x090414, 0.055);

            populateConfigSelector();
            rebuildHotspotData();

            const initialPreset = getCameraPreset('front');
            state.targetCamPos.copy(initialPreset.pos);
            state.targetLookAt.copy(initialPreset.target);

            camera = new THREE.PerspectiveCamera(42, container.clientWidth / container.clientHeight, 0.1, 100);
            camera.position.copy(state.targetCamPos);

            const isMobile = window.innerWidth <= 768;
            renderer = new THREE.WebGLRenderer({ antialias: !isMobile, powerPreference: 'high-performance' });
            renderer.setSize(container.clientWidth, container.clientHeight);
            renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.35 : 1.8));
            renderer.shadowMap.enabled = !isMobile;
            renderer.shadowMap.type = THREE.PCFSoftShadowMap;
            renderer.toneMapping = THREE.ACESFilmicToneMapping;
            renderer.toneMappingExposure = 1.25;
            container.appendChild(renderer.domElement);

            controls = new THREE.OrbitControls(camera, renderer.domElement);
            controls.enableDamping = true;
            controls.dampingFactor = isMobile ? 0.075 : 0.06;
            controls.rotateSpeed = isMobile ? 0.95 : 0.85;
            controls.zoomSpeed = isMobile ? 1.15 : 0.9;
            controls.panSpeed = isMobile ? 0.75 : 0.8;
            controls.minDistance = 1.4;
            controls.maxDistance = 16.0;
            controls.maxPolarAngle = Math.PI * 0.495;
            controls.target.copy(state.targetLookAt);
            controls.autoRotate = state.autoRotate;
            controls.autoRotateSpeed = 1.6;

            // 用户手动拖动旋转后，自动旋转自动停止
            controls.addEventListener('start', () => {
                state.cameraAnimating = false;
                if (state.autoRotate) {
                    state.autoRotate = false;
                    controls.autoRotate = false;
                    const autoBtn = document.getElementById('btn-autorotate');
                    if (autoBtn) autoBtn.classList.remove('active');
                }
            });

            setupLights();
            setupEnvironmentMap();
            buildEnvironment();
            buildServerRack();
            initHotspots();
            syncConfigUI();
            bindEvents();

            const autoBtn = document.getElementById('btn-autorotate');
            if (autoBtn) autoBtn.classList.toggle('active', state.autoRotate);
        }

        function setupLights() {
            const ambientLight = new THREE.AmbientLight(0x6d28d9, 0.65);
            scene.add(ambientLight);

            // 主斜上方冷白/淡紫主光源
            const dirLight = new THREE.DirectionalLight(0xe9d5ff, 1.4);
            dirLight.position.set(5, 8, 6);
            dirLight.castShadow = true;
            dirLight.shadow.mapSize.width = 1024;
            dirLight.shadow.mapSize.height = 1024;
            scene.add(dirLight);

            // 左侧青蓝色轮廓补光
            const cyanLight = new THREE.PointLight(0x38bdf8, 2.2, 12);
            cyanLight.position.set(-3.2, 2.5, 2.8);
            scene.add(cyanLight);

            // 右后方霓虹紫氛围光
            const purpleLight = new THREE.PointLight(0xa855f7, 2.6, 12);
            purpleLight.position.set(3.2, 2.2, -3.0);
            scene.add(purpleLight);

            // 机柜内部核心发光点光源
            const coreLight = new THREE.PointLight(0x7e22ce, 2.0, 3.5);
            coreLight.position.set(0, 2.0, 0.2);
            coreLight.name = 'coreInternalLight';
            scene.add(coreLight);

            // 前方白色高光点光源（强化金属反光锐度）
            const highlightLight = new THREE.PointLight(0xffffff, 3.2, 9);
            highlightLight.position.set(0, 3.6, 4.6);
            scene.add(highlightLight);

            // 侧后方冷白轮廓光（勾勒金属边缘）
            const rimLight = new THREE.DirectionalLight(0xbfdbfe, 1.1);
            rimLight.position.set(-4, 3, -5);
            scene.add(rimLight);
        }

        /**
         * 程序化生成工作室环境贴图，赋予金属材质真实反射（无外部贴图依赖）
         */
        function setupEnvironmentMap() {
            const canvas = document.createElement('canvas');
            canvas.width = 1024;
            canvas.height = 512;
            const ctx = canvas.getContext('2d');

            const bg = ctx.createLinearGradient(0, 0, 1024, 0);
            bg.addColorStop(0, '#0b0616');
            bg.addColorStop(0.2, '#23104a');
            bg.addColorStop(0.38, '#b9a6ff');
            bg.addColorStop(0.5, '#ffffff');
            bg.addColorStop(0.62, '#aee4ff');
            bg.addColorStop(0.82, '#16344e');
            bg.addColorStop(1, '#090512');
            ctx.fillStyle = bg;
            ctx.fillRect(0, 0, 1024, 512);

            const topGlow = ctx.createLinearGradient(0, 0, 0, 260);
            topGlow.addColorStop(0, 'rgba(255,255,255,0.95)');
            topGlow.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = topGlow;
            ctx.fillRect(0, 0, 1024, 260);

            const tex = new THREE.CanvasTexture(canvas);
            tex.mapping = THREE.EquirectangularReflectionMapping;
            tex.encoding = THREE.sRGBEncoding;

            const pmrem = new THREE.PMREMGenerator(renderer);
            const envMap = pmrem.fromEquirectangular(tex).texture;
            scene.environment = envMap;
            tex.dispose();
            pmrem.dispose();
        }

        function buildEnvironment() {
            // 反射金属感地面
            const floorGeo = new THREE.PlaneGeometry(40, 40);
            const floorMat = new THREE.MeshStandardMaterial({
                color: 0x0b0518,
                roughness: 0.25,
                metalness: 0.8
            });
            const floor = new THREE.Mesh(floorGeo, floorMat);
            floor.rotation.x = -Math.PI / 2;
            floor.receiveShadow = true;
            scene.add(floor);

            // 霓虹紫/青双层科技网格线
            const gridHelper = new THREE.GridHelper(28, 42, 0x9333ea, 0x2e1065);
            gridHelper.position.y = 0.005;
            scene.add(gridHelper);

            // 机柜底座光环
            const ringGeo = new THREE.RingGeometry(1.15, 1.24, 64);
            const ringMat = new THREE.MeshBasicMaterial({
                color: 0x38bdf8,
                side: THREE.DoubleSide,
                transparent: true,
                opacity: 0.55
            });
            const ring = new THREE.Mesh(ringGeo, ringMat);
            ring.rotation.x = -Math.PI / 2;
            ring.position.y = 0.01;
            scene.add(ring);

            // 环绕地面向机柜汇聚的发光光纤数据流线条
            const curveConfigs = [
                { pts: [[-4.5, 0.04, 2.5], [-1.8, 0.04, 1.4], [-0.4, 0.04, 0.65]], color: 0x38bdf8 },
                { pts: [[4.5, 0.04, 2.2], [1.9, 0.04, 1.2], [0.4, 0.04, 0.65]], color: 0xc084fc },
                { pts: [[-4.2, 0.04, -2.6], [-1.6, 0.04, -1.3], [-0.35, 0.04, -0.65]], color: 0xa855f7 },
                { pts: [[4.2, 0.04, -2.4], [1.7, 0.04, -1.2], [0.35, 0.04, -0.65]], color: 0x38bdf8 }
            ];

            curveConfigs.forEach((cfg, idx) => {
                const vectors = cfg.pts.map(p => new THREE.Vector3(...p));
                const curve = new THREE.CatmullRomCurve3(vectors);
                const tubeGeo = new THREE.TubeGeometry(curve, 40, 0.014, 8, false);
                const tubeMat = new THREE.MeshBasicMaterial({
                    color: cfg.color,
                    transparent: true,
                    opacity: 0.4
                });
                const tube = new THREE.Mesh(tubeGeo, tubeMat);
                scene.add(tube);

                // 数据脉冲光点
                const pulseGeo = new THREE.SphereGeometry(0.036, 12, 12);
                const pulseMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
                const pulse = new THREE.Mesh(pulseGeo, pulseMat);
                scene.add(pulse);

                dataStreams.push({
                    curve,
                    mesh: pulse,
                    progress: idx * 0.25,
                    speed: 0.35
                });
            });
        }

        function shadeColor(hex, factor) {
            const r = Math.max(0, Math.min(255, Math.round(((hex >> 16) & 0xff) * factor)));
            const g = Math.max(0, Math.min(255, Math.round(((hex >> 8) & 0xff) * factor)));
            const b = Math.max(0, Math.min(255, Math.round((hex & 0xff) * factor)));
            return (r << 16) | (g << 8) | b;
        }

        function buildServerRack() {
            if (serverGroup) {
                scene.remove(serverGroup);
            }
            fans = [];
            statusLeds = [];
            wireframes = [];

            const cfg = SERVER_CONFIGS[state.selectedIndex] || SERVER_CONFIGS[0];
            const spec = ARCHETYPE_SPECS[cfg.archetype] || ARCHETYPE_SPECS.workstation_compact;

            serverGroup = new THREE.Group();
            scene.add(serverGroup);

            const rackW = spec.rackW;
            const rackH = spec.rackH;
            const rackD = spec.rackD;

            // 不同档位呈现不同深浅的机柜配色（低档偏亮、高档更深沉）
            const shadeFactor = 0.82 + (state.selectedIndex / Math.max(1, SERVER_CONFIGS.length - 1)) * 0.55;
            const frameColor = shadeColor(spec.frameColor, shadeFactor);

            const frameMat = new THREE.MeshPhysicalMaterial({
                color: frameColor,
                metalness: 1.0,
                roughness: 0.24,
                emissive: new THREE.Color(spec.accentColor),
                emissiveIntensity: 0.18,
                clearcoat: 0.55,
                clearcoatRoughness: 0.28
            });
            const darkMetalMat = new THREE.MeshPhysicalMaterial({
                color: 0x171226,
                metalness: 0.92,
                roughness: 0.38,
                clearcoat: 0.4,
                clearcoatRoughness: 0.35
            });
            const neonCyanMat = new THREE.MeshBasicMaterial({ color: spec.secondaryColor });
            const neonPurpleMat = new THREE.MeshBasicMaterial({ color: spec.accentColor });

            // 多色材质体系（告别单色，丰富金属与 LED 层次）
            const goldMat = new THREE.MeshPhysicalMaterial({
                color: 0xf6c453, metalness: 1.0, roughness: 0.14,
                emissive: 0x6b4a00, emissiveIntensity: 0.12,
                clearcoat: 1.0, clearcoatRoughness: 0.1
            });
            const copperMat = new THREE.MeshPhysicalMaterial({
                color: 0xd97757, metalness: 1.0, roughness: 0.22,
                emissive: 0x5c2a12, emissiveIntensity: 0.1,
                clearcoat: 0.75, clearcoatRoughness: 0.2
            });
            const ledPalette = [
                new THREE.MeshBasicMaterial({ color: 0x34d399 }),
                new THREE.MeshBasicMaterial({ color: 0xfbbf24 }),
                new THREE.MeshBasicMaterial({ color: 0xfb7185 }),
                new THREE.MeshBasicMaterial({ color: 0xf8fafc }),
                new THREE.MeshBasicMaterial({ color: 0xf472b6 }),
                new THREE.MeshBasicMaterial({ color: 0x22d3ee })
            ];

            // 1. 机柜底座与顶盖
            const baseMesh = new THREE.Mesh(new THREE.BoxGeometry(rackW + 0.06, 0.12, rackD + 0.06), frameMat);
            baseMesh.position.y = 0.06;
            baseMesh.castShadow = true;
            baseMesh.receiveShadow = true;
            serverGroup.add(baseMesh);

            // 底座四角金色脚垫
            const footGeo = new THREE.CylinderGeometry(0.045, 0.055, 0.035, 16);
            [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(sgn => {
                const foot = new THREE.Mesh(footGeo, goldMat);
                foot.position.set(sgn[0] * (rackW / 2 + 0.01), 0.02, sgn[1] * (rackD / 2 + 0.01));
                serverGroup.add(foot);
            });

            const topMesh = new THREE.Mesh(new THREE.BoxGeometry(rackW + 0.06, 0.12, rackD + 0.06), frameMat);
            topMesh.position.y = rackH + 0.06;
            topMesh.castShadow = true;
            serverGroup.add(topMesh);

            // 顶盖散热格栅（细密横向鳍片，金属质感）
            const ventGeo = new THREE.BoxGeometry(rackW - 0.18, 0.016, rackD - 0.2);
            for (let i = 0; i < 4; i++) {
                const vent = new THREE.Mesh(ventGeo, darkMetalMat);
                vent.position.set(0, rackH + 0.125, -rackD / 2 + 0.1 + i * ((rackD - 0.2) / 3));
                serverGroup.add(vent);
            }

            // 顶盖前沿 RGB 多色跑马灯条
            const topGlowStrip = new THREE.Mesh(new THREE.BoxGeometry(rackW - 0.1, 0.022, 0.022), neonCyanMat);
            topGlowStrip.position.set(0, rackH + 0.06, rackD / 2 + 0.032);
            serverGroup.add(topGlowStrip);

            const topRgbCount = 8;
            for (let i = 0; i < topRgbCount; i++) {
                const seg = new THREE.Mesh(
                    new THREE.BoxGeometry((rackW - 0.12) / topRgbCount - 0.006, 0.012, 0.012),
                    ledPalette[i % ledPalette.length]
                );
                const sx = -(rackW - 0.12) / 2 + (i + 0.5) * ((rackW - 0.12) / topRgbCount);
                seg.position.set(sx, rackH + 0.095, rackD / 2 + 0.03);
                serverGroup.add(seg);
                statusLeds.push({ mesh: seg, phase: i * 0.35 });
            }

            // 2. 四根立柱（带竖直多色刻度灯条）
            const pillarGeo = new THREE.BoxGeometry(0.075, rackH, 0.075);
            const pillarOffsets = [
                [-rackW / 2 + 0.04, rackH / 2 + 0.06, rackD / 2 - 0.04],
                [ rackW / 2 - 0.04, rackH / 2 + 0.06, rackD / 2 - 0.04],
                [-rackW / 2 + 0.04, rackH / 2 + 0.06, -rackD / 2 + 0.04],
                [ rackW / 2 - 0.04, rackH / 2 + 0.06, -rackD / 2 + 0.04]
            ];
            pillarOffsets.forEach((pos, pi) => {
                const pillar = new THREE.Mesh(pillarGeo, frameMat);
                pillar.position.set(...pos);
                pillar.castShadow = true;
                serverGroup.add(pillar);

                const strip = new THREE.Mesh(
                    new THREE.BoxGeometry(0.02, rackH - 0.3, 0.02),
                    ledPalette[(pi * 2 + 1) % ledPalette.length]
                );
                const stripX = pos[0] > 0 ? pos[0] - 0.048 : pos[0] + 0.048;
                strip.position.set(stripX, pos[1], pos[2]);
                serverGroup.add(strip);
            });

            // 3. 左右侧板
            sidePanelsGroup = new THREE.Group();
            serverGroup.add(sidePanelsGroup);

            const accentHexStr = '#' + spec.accentColor.toString(16).padStart(6, '0');
            const secondaryHexStr = '#' + spec.secondaryColor.toString(16).padStart(6, '0');
            const sideTex = createNeuralSideTexture(accentHexStr, secondaryHexStr);
            const sideMat = new THREE.MeshPhysicalMaterial({
                map: sideTex,
                emissiveMap: sideTex,
                emissive: new THREE.Color(spec.accentColor),
                emissiveIntensity: 0.7,
                metalness: 0.7,
                roughness: 0.28,
                clearcoat: 0.8,
                clearcoatRoughness: 0.15
            });

            const leftPanel = new THREE.Mesh(new THREE.BoxGeometry(0.028, rackH - 0.06, rackD - 0.08), sideMat);
            leftPanel.position.set(-rackW / 2 - 0.01, rackH / 2 + 0.06, 0);
            leftPanel.name = 'leftPanel';
            sidePanelsGroup.add(leftPanel);

            const rightPanel = new THREE.Mesh(new THREE.BoxGeometry(0.028, rackH - 0.06, rackD - 0.08), sideMat);
            rightPanel.position.set(rackW / 2 + 0.01, rackH / 2 + 0.06, 0);
            rightPanel.name = 'rightPanel';
            sidePanelsGroup.add(rightPanel);

            // 4. 机柜内部算力与散热结构（按不同配置形态呈现显著差异）
            gpuDrawerGroup = new THREE.Group();
            serverGroup.add(gpuDrawerGroup);

            // 底部电源阵列
            const psuH = Math.min(0.55, rackH * 0.16);
            const psuChassis = new THREE.Mesh(new THREE.BoxGeometry(rackW - 0.18, psuH, rackD - 0.22), darkMetalMat);
            psuChassis.position.set(0, 0.14 + psuH / 2, 0);
            serverGroup.add(psuChassis);

            const psuCount = spec.isCluster ? 8 : (spec.gpuCount >= 8 ? 6 : 3);
            for (let i = 0; i < psuCount; i++) {
                const spanW = rackW - 0.26;
                const stepX = psuCount > 1 ? spanW / (psuCount - 1) : 0;
                const px = psuCount > 1 ? -spanW / 2 + i * stepX : 0;
                const psuW = Math.min(0.14, spanW / psuCount * 0.8);
                const psuModule = new THREE.Mesh(new THREE.BoxGeometry(psuW, psuH * 0.72, 0.06), frameMat);
                psuModule.position.set(px, 0.14 + psuH / 2, rackD / 2 - 0.11);
                serverGroup.add(psuModule);

                // 金色热插拔把手
                const handle = new THREE.Mesh(new THREE.BoxGeometry(psuW * 0.7, 0.02, 0.028), goldMat);
                handle.position.set(px, 0.14 + psuH * 0.94, rackD / 2 - 0.13);
                serverGroup.add(handle);

                // 双色状态 LED（绿=正常 / 琥珀=负载，红=告警 循环点缀）
                const led = new THREE.Mesh(
                    new THREE.BoxGeometry(0.038, 0.014, 0.01),
                    i % 4 === 3 ? ledPalette[2] : (i % 2 === 0 ? ledPalette[0] : ledPalette[1])
                );
                led.position.set(px, 0.14 + psuH * 0.82, rackD / 2 - 0.075);
                serverGroup.add(led);
                statusLeds.push({ mesh: led, phase: i * 0.7 });

                // 底部散热风口金属条
                const ventBar = new THREE.Mesh(new THREE.BoxGeometry(psuW * 0.82, 0.012, 0.02), darkMetalMat);
                ventBar.position.set(px, 0.14 + psuH * 0.1, rackD / 2 - 0.1);
                serverGroup.add(ventBar);
            }

            // 风扇墙模组（爆炸视图向前抽出）
            const fanWallGroup = new THREE.Group();
            fanWallGroup.name = 'fanWall';
            gpuDrawerGroup.add(fanWallGroup);

            const fanY = rackH * 0.42;
            const fanBoxH = Math.min(0.68, rackH * 0.22);
            const fanFrameBox = new THREE.Mesh(new THREE.BoxGeometry(rackW - 0.18, fanBoxH, 0.24), darkMetalMat);
            fanFrameBox.position.set(0, fanY, rackD * 0.26);
            fanWallGroup.add(fanFrameBox);

            const fanRadius = Math.min(0.115, (rackW - 0.26) / (spec.fanCols * 2.4));
            for (let row = 0; row < spec.fanRows; row++) {
                for (let col = 0; col < spec.fanCols; col++) {
                    const fx = spec.fanCols > 1 ? -(rackW - 0.34) / 2 + col * ((rackW - 0.34) / (spec.fanCols - 1)) : 0;
                    const fy = spec.fanRows > 1 ? fanY - fanBoxH * 0.24 + row * (fanBoxH * 0.48) : fanY;
                    const fz = rackD * 0.26 + 0.13;

                    const ring = new THREE.Mesh(
                        new THREE.TorusGeometry(fanRadius, 0.012, 14, 32),
                        row === 0 ? neonPurpleMat : neonCyanMat
                    );
                    ring.position.set(fx, fy, fz);
                    fanWallGroup.add(ring);

                    // 外层金属护圈
                    const guard = new THREE.Mesh(new THREE.TorusGeometry(fanRadius + 0.022, 0.006, 10, 32), darkMetalMat);
                    guard.position.set(fx, fy, fz);
                    fanWallGroup.add(guard);

                    const bladePivot = new THREE.Group();
                    bladePivot.position.set(fx, fy, fz - 0.01);
                    const hub = new THREE.Mesh(new THREE.CylinderGeometry(fanRadius * 0.26, fanRadius * 0.26, 0.028, 18), goldMat);
                    hub.rotation.x = Math.PI / 2;
                    bladePivot.add(hub);

                    const bladeColor = (col + row) % ledPalette.length;
                    const bladeMat = new THREE.MeshPhysicalMaterial({
                        color: 0x2b1a4d,
                        emissive: ledPalette[bladeColor].color,
                        emissiveIntensity: 0.55,
                        metalness: 0.7,
                        roughness: 0.25,
                        clearcoat: 0.6,
                        clearcoatRoughness: 0.2
                    });
                    for (let b = 0; b < 9; b++) {
                        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.02, fanRadius * 0.82, 0.008), bladeMat);
                        const angle = (b / 9) * Math.PI * 2;
                        blade.position.set(Math.cos(angle) * fanRadius * 0.52, Math.sin(angle) * fanRadius * 0.52, 0);
                        blade.rotation.z = angle + 0.5;
                        blade.rotation.y = 0.38;
                        bladePivot.add(blade);
                    }
                    fanWallGroup.add(bladePivot);
                    fans.push(bladePivot);
                }
            }

            // 核心 GPU 算力刀片模组（按配置档位调整排数与列数）
            const gpuCoreGroup = new THREE.Group();
            gpuCoreGroup.name = 'gpuCore';
            gpuDrawerGroup.add(gpuCoreGroup);

            const coreY = rackH * 0.65;
            const coreH = Math.min(0.82, rackH * 0.26);
            const hgBase = new THREE.Mesh(new THREE.BoxGeometry(rackW - 0.18, coreH, rackD - 0.24), darkMetalMat);
            hgBase.position.set(0, coreY, 0);
            gpuCoreGroup.add(hgBase);

            const heatsinkMat = new THREE.MeshPhysicalMaterial({
                color: spec.hasLiquid ? 0x24486b : 0x5a3d8f,
                metalness: 1.0,
                roughness: 0.32,
                emissive: spec.hasLiquid ? 0x0a1a2a : 0x1c0f3a,
                emissiveIntensity: 0.28,
                clearcoat: 0.5,
                clearcoatRoughness: 0.3
            });

            const gpuCols = cfg.gpuCount === 1 ? 1 : (cfg.gpuCount === 2 ? 2 : 4);
            const gpuRows = cfg.gpuCount >= 8 ? 2 : 1;
            const cardW = Math.min(0.22, (rackW - 0.28) / gpuCols - 0.03);
            const cardH = Math.min(0.32, (coreH - 0.12) / gpuRows - 0.04);
            const cardD = rackD * 0.42;

            const finGeo = new THREE.BoxGeometry(cardW * 0.9, 0.018, cardD * 0.18);
            const finCount = 5;

            for (let row = 0; row < gpuRows; row++) {
                for (let col = 0; col < gpuCols; col++) {
                    const gx = gpuCols > 1 ? -(rackW - 0.34) / 2 + col * ((rackW - 0.34) / (gpuCols - 1)) : 0;
                    const gy = gpuRows > 1 ? coreY - coreH * 0.22 + row * (coreH * 0.44) : coreY;
                    const gz = rackD * 0.2;
                    const ledIdx = (row * gpuCols + col) % ledPalette.length;

                    const gpuCard = new THREE.Mesh(new THREE.BoxGeometry(cardW, cardH, cardD), heatsinkMat);
                    gpuCard.position.set(gx, gy, gz);
                    gpuCoreGroup.add(gpuCard);

                    // 正面散热鳍片阵列（层叠金属片）
                    for (let f = 0; f < finCount; f++) {
                        const fin = new THREE.Mesh(finGeo, darkMetalMat);
                        const fy = gy - cardH * 0.34 + f * (cardH * 0.68 / (finCount - 1));
                        fin.position.set(gx, fy, gz + cardD * 0.32);
                        gpuCoreGroup.add(fin);
                    }

                    // 底部金色金手指
                    const finger = new THREE.Mesh(new THREE.BoxGeometry(cardW * 0.92, 0.03, cardD * 0.1), goldMat);
                    finger.position.set(gx, gy - cardH * 0.46, gz);
                    gpuCoreGroup.add(finger);

                    // 多色品牌发光条
                    const glowBar = new THREE.Mesh(
                        new THREE.BoxGeometry(cardW * 0.7, 0.02, 0.02),
                        ledPalette[ledIdx]
                    );
                    glowBar.position.set(gx, gy + cardH * 0.38, gz + cardD * 0.52);
                    gpuCoreGroup.add(glowBar);
                    statusLeds.push({ mesh: glowBar, phase: ledIdx * 0.5 });

                    // 液冷：铜色进出水双管；风冷：顶部导流鳍片
                    if (spec.hasLiquid) {
                        [-1, 1].forEach(sgn => {
                            const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, cardH * 1.1, 10), copperMat);
                            pipe.position.set(gx + sgn * cardW * 0.3, gy, gz + cardD * 0.5);
                            gpuCoreGroup.add(pipe);
                        });
                    }
                }
            }

            // 顶部交换机与主控节点（48U 超算集群额外增加顶置 InfiniBand 交换机层）
            topSwitchGroup = new THREE.Group();
            serverGroup.add(topSwitchGroup);

            const topNodeY = rackH * 0.86;
            const nodeBox = new THREE.Mesh(new THREE.BoxGeometry(rackW - 0.18, Math.min(0.28, rackH * 0.1), rackD - 0.22), frameMat);
            nodeBox.position.set(0, topNodeY, 0);
            topSwitchGroup.add(nodeBox);

            // 主控节点前端多色端口指示灯阵列
            const nodePortCount = 6;
            for (let i = 0; i < nodePortCount; i++) {
                const port = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.02), ledPalette[i % ledPalette.length]);
                const ppx = -(rackW - 0.34) / 2 + i * ((rackW - 0.34) / (nodePortCount - 1));
                port.position.set(ppx, topNodeY, rackD / 2 - 0.1);
                topSwitchGroup.add(port);
                statusLeds.push({ mesh: port, phase: i * 0.6 });
            }

            // 金色铭牌
            const nameplate = new THREE.Mesh(new THREE.BoxGeometry(rackW * 0.32, 0.05, 0.012), goldMat);
            nameplate.position.set(0, topNodeY - Math.min(0.28, rackH * 0.1) * 0.52, rackD / 2 - 0.09);
            topSwitchGroup.add(nameplate);

            if (spec.isCluster) {
                const switchBox = new THREE.Mesh(new THREE.BoxGeometry(rackW - 0.12, 0.22, rackD - 0.18), darkMetalMat);
                switchBox.position.set(0, rackH + 0.23, 0);
                topSwitchGroup.add(switchBox);

                const switchGlow = new THREE.Mesh(new THREE.BoxGeometry(rackW - 0.2, 0.024, 0.024), neonCyanMat);
                switchGlow.position.set(0, rackH + 0.23, rackD / 2 - 0.08);
                topSwitchGroup.add(switchGlow);

                // 顶置交换机多色端口阵列
                const swPortCount = 9;
                for (let i = 0; i < swPortCount; i++) {
                    const swPort = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, 0.02), ledPalette[(i + 2) % ledPalette.length]);
                    const spx = -(rackW - 0.26) / 2 + i * ((rackW - 0.26) / (swPortCount - 1));
                    swPort.position.set(spx, rackH + 0.23, rackD / 2 - 0.08);
                    topSwitchGroup.add(swPort);
                    statusLeds.push({ mesh: swPort, phase: i * 0.5 });
                }
            }

            // 5. 背部高速光模块与线缆（爆炸视图向后展开）
            backCableGroup = new THREE.Group();
            serverGroup.add(backCableGroup);

            const backPlate = new THREE.Mesh(new THREE.BoxGeometry(rackW - 0.16, rackH * 0.42, 0.06), darkMetalMat);
            backPlate.position.set(0, rackH * 0.6, -rackD / 2 + 0.08);
            backCableGroup.add(backPlate);

            const portCount = spec.isCluster ? 10 : (cfg.price >= 400000 || spec.gpuCount >= 8 ? 8 : 4);
            for (let i = 0; i < portCount; i++) {
                const spanPx = rackW - 0.34;
                const px = portCount > 1 ? -spanPx / 2 + i * (spanPx / (portCount - 1)) : 0;
                const py = rackH * 0.65;
                const pz = -rackD / 2 + 0.04;

                const transceiver = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.12, 0.07), i % 3 === 0 ? goldMat : neonCyanMat);
                transceiver.position.set(px, py, pz);
                backCableGroup.add(transceiver);

                const cableCurve = new THREE.CatmullRomCurve3([
                    new THREE.Vector3(px, py, pz - 0.02),
                    new THREE.Vector3(px * 1.12, py - rackH * 0.1, pz - 0.16),
                    new THREE.Vector3(px * 0.85, py - rackH * 0.26, pz - 0.1),
                    new THREE.Vector3(px * 0.65, rackH * 0.24, pz - 0.04)
                ]);
                const cableGeo = new THREE.TubeGeometry(cableCurve, 20, 0.01, 6, false);
                const cableMat = new THREE.MeshBasicMaterial({
                    color: ledPalette[i % ledPalette.length].color
                });
                const cableMesh = new THREE.Mesh(cableGeo, cableMat);
                backCableGroup.add(cableMesh);
            }

            // 6. 可开合的机柜前门
            doorPivot = new THREE.Group();
            doorPivot.position.set(rackW / 2 - 0.02, rackH / 2 + 0.06, rackD / 2 + 0.02);
            serverGroup.add(doorPivot);

            const doorFrameGroup = new THREE.Group();
            doorFrameGroup.position.set(-(rackW / 2 - 0.02), 0, 0);
            doorPivot.add(doorFrameGroup);

            const doorH = rackH - 0.04;
            const doorW = rackW - 0.02;

            const leftBar = new THREE.Mesh(new THREE.BoxGeometry(0.055, doorH, 0.036), frameMat);
            leftBar.position.set(-doorW / 2 + 0.028, 0, 0);
            doorFrameGroup.add(leftBar);

            const rightBar = new THREE.Mesh(new THREE.BoxGeometry(0.055, doorH, 0.036), frameMat);
            rightBar.position.set(doorW / 2 - 0.028, 0, 0);
            doorFrameGroup.add(rightBar);

            const topBar = new THREE.Mesh(new THREE.BoxGeometry(doorW, 0.07, 0.036), frameMat);
            topBar.position.set(0, doorH / 2 - 0.035, 0);
            doorFrameGroup.add(topBar);

            const botBar = new THREE.Mesh(new THREE.BoxGeometry(doorW, 0.07, 0.036), frameMat);
            botBar.position.set(0, -doorH / 2 + 0.035, 0);
            doorFrameGroup.add(botBar);

            const doorStripL = new THREE.Mesh(new THREE.BoxGeometry(0.014, doorH - 0.18, 0.014), neonPurpleMat);
            doorStripL.position.set(-doorW / 2 + 0.06, 0, 0.02);
            doorFrameGroup.add(doorStripL);

            const doorStripR = new THREE.Mesh(new THREE.BoxGeometry(0.014, doorH - 0.18, 0.014), neonCyanMat);
            doorStripR.position.set(doorW / 2 - 0.06, 0, 0.02);
            doorFrameGroup.add(doorStripR);

            // 金色门把手
            const handleBar = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.2, 0.05), goldMat);
            handleBar.position.set(doorW / 2 - 0.045, doorH * 0.18, 0.045);
            doorFrameGroup.add(handleBar);

            // 门顶多色状态指示灯带
            const doorLedCount = 6;
            for (let i = 0; i < doorLedCount; i++) {
                const dLed = new THREE.Mesh(
                    new THREE.BoxGeometry(doorW / doorLedCount - 0.05, 0.02, 0.02),
                    ledPalette[i % ledPalette.length]
                );
                const dlx = -doorW / 2 + 0.1 + i * ((doorW - 0.2) / doorLedCount);
                dLed.position.set(dlx, doorH / 2 - 0.02, 0.03);
                doorFrameGroup.add(dLed);
                statusLeds.push({ mesh: dLed, phase: i * 0.8 });
            }

            const meshDoorTex = createMeshDoorTexture();
            const glassDoorMat = new THREE.MeshPhysicalMaterial({
                color: 0x2e1065,
                map: meshDoorTex,
                transparent: true,
                opacity: 0.45,
                roughness: 0.15,
                metalness: 0.2,
                depthWrite: false
            });
            const glassPane = new THREE.Mesh(new THREE.PlaneGeometry(doorW - 0.11, doorH - 0.14), glassDoorMat);
            glassPane.position.set(0, 0, 0.005);
            doorFrameGroup.add(glassPane);

            // 预生成 X 光线框叠加层
            serverGroup.traverse(child => {
                if (child.isMesh && child.geometry) {
                    const edges = new THREE.EdgesGeometry(child.geometry, 28);
                    const line = new THREE.LineSegments(
                        edges,
                        new THREE.LineBasicMaterial({ color: spec.secondaryColor, transparent: true, opacity: 0.45 })
                    );
                    line.visible = state.xray;
                    child.add(line);
                    wireframes.push({ mesh: child, line });
                }
            });

            // 若当前处于透视状态，则对新模型重新应用透视效果
            if (state.xray) {
                xrayOrigMaterials.clear();
                applyXray();
            }
        }

        /**
         * 填充 25 个精准预算档位下拉选择器
         */
        function populateConfigSelector() {
            const selector = document.getElementById('config-selector');
            if (!selector) return;
            selector.innerHTML = SERVER_CONFIGS.map((cfg, idx) =>
                `<option value="${idx}">${cfg.budget} · ${cfg.gpu.replace(/^\d+×\s*/, '')}</option>`
            ).join('');
            selector.value = String(state.selectedIndex);
        }

        /**
         * 同步顶部指标条、硬件配置清单抽屉与热点详情内容
         */
        function syncConfigUI() {
            const cfg = SERVER_CONFIGS[state.selectedIndex] || SERVER_CONFIGS[0];
            const spec = ARCHETYPE_SPECS[cfg.archetype] || ARCHETYPE_SPECS.workstation_compact;


            const loadFactor = 0.35 + state.load * 0.65;
            const liveFlops = (cfg.baseFlopsNum * loadFactor);
            const liveFlopsText = liveFlops >= 1
                ? `${liveFlops.toFixed(1)} PFLOPS`
                : `${Math.round(liveFlops * 1000)} TFLOPS`;
            const livePowerText = `${(cfg.basePowerKw * (0.45 + state.load * 0.55)).toFixed(2)} kW`;

            const kpiBudget = document.getElementById('kpi-budget');
            const kpiFlops = document.getElementById('kpi-flops');
            const kpiIncome = document.getElementById('kpi-income');
            const kpiPower = document.getElementById('kpi-power');
            const kpiPayback = document.getElementById('kpi-payback');

            if (kpiBudget) kpiBudget.textContent = cfg.budget;
            if (kpiFlops) kpiFlops.textContent = `${liveFlopsText} (${cfg.flops.includes('FP4') ? 'FP4' : cfg.flops.includes('FP16') ? 'FP16' : 'FP8'})`;
            if (kpiIncome) kpiIncome.textContent = cfg.income;
            if (kpiPower) kpiPower.textContent = `${cfg.powerMonth} (${livePowerText})`;
            if (kpiPayback) kpiPayback.textContent = cfg.payback;

            const drawerTag = document.getElementById('specs-drawer-tag');
            const drawerTitle = document.getElementById('specs-drawer-title');
            const drawerList = document.getElementById('specs-drawer-list');

            if (drawerTag) drawerTag.textContent = t('dv_sel_prefix') + ' ' + cfg.budget + ' · ' + cfg.formLabel;
            if (drawerTitle) drawerTitle.textContent = `${cfg.gpu}`;
            if (drawerList) {
                const rows = [
                    { label: t('dv_spec_gpu'), val: cfg.gpu },
                    { label: t('dv_spec_cpu'), val: cfg.cpu },
                    { label: t('dv_spec_board'), val: cfg.boardCase },
                    { label: t('dv_spec_ram'), val: cfg.ram },
                    { label: t('dv_spec_net'), val: cfg.network },
                    { label: t('dv_spec_stg'), val: cfg.storage },
                    { label: t('dv_spec_pwr'), val: cfg.powerCooling },
                    { label: t('dv_spec_flops'), val: cfg.flops },
                    { label: t('dv_spec_income'), val: cfg.income },
                    { label: t('dv_spec_power'), val: cfg.powerMonth },
                    { label: t('dv_spec_payback'), val: cfg.payback }
                ];
                drawerList.innerHTML = rows.map(r => `
                    <div class="flex items-start justify-between gap-3 bg-purple-950/55 border border-purple-500/20 rounded-xl px-3 py-2">
                        <span class="text-purple-300/85 shrink-0 font-medium">${r.label}</span>
                        <span class="text-cyan-200 font-semibold text-right">${r.val}</span>
                    </div>
                `).join('');
            }

            rebuildHotspotData();
            hotspotAnchors = hardwareHotspots.map(h => h.localPos.clone());
            void spec;
        }

        /**
         * 切换配置档位并重建对应形态的 3D 模型
         */
        function selectConfigByIndex(index) {
            const safeIdx = Math.max(0, Math.min(SERVER_CONFIGS.length - 1, Number(index) || 0));
            state.selectedIndex = safeIdx;
            const selector = document.getElementById('config-selector');
            if (selector && selector.value !== String(safeIdx)) {
                selector.value = String(safeIdx);
            }
            buildServerRack();
            syncConfigUI();
            renderModelTabs();
            const purchasePrice = document.getElementById('purchase-price');
            if (purchasePrice) purchasePrice.textContent = SERVER_CONFIGS[safeIdx].budget;
            updatePurchaseNry();

            const activeViewBtn = document.querySelector('.view-btn.active');
            const preset = getCameraPreset(activeViewBtn ? activeViewBtn.dataset.view : 'front');
            state.targetCamPos.copy(preset.pos);
            state.targetLookAt.copy(preset.target);
            state.cameraAnimating = true;
        }

        /**
         * 创建 3D 硬件锚点 DOM 元素并绑定点击交互
         */
        function initHotspots() {
            const layer = document.getElementById('hotspots-layer');
            hardwareHotspots.forEach(item => {
                const el = document.createElement('div');
                el.className = 'hotspot-marker pointer-events-auto';
                el.innerHTML = `<div class="hotspot-dot">${item.label}</div>`;
                el.addEventListener('click', (e) => {
                    e.stopPropagation();
                    showHardwareCard(item);
                });
                layer.appendChild(el);
                hotspotElements.push(el);
                hotspotAnchors.push(item.localPos.clone());
            });
        }

        /**
         * 显示硬件详情卡片（桌面端右上悬浮 / 手机端底部滑出）
         */
        function showHardwareCard(item) {
            const card = document.getElementById('info-card');
            if (!card) return;
            const badgeEl = document.getElementById('card-badge');
            const titleEl = document.getElementById('card-title');
            const descEl = document.getElementById('card-desc');
            if (badgeEl) badgeEl.textContent = item.badge;
            if (titleEl) titleEl.textContent = item.title;
            if (descEl) descEl.textContent = item.desc;

            const specsGrid = document.getElementById('card-specs');
            if (specsGrid) {
                specsGrid.innerHTML = item.specs.map(s => `
                    <div class="bg-purple-950/60 border border-purple-500/25 rounded-xl px-2.5 py-2">
                        <div class="text-[10px] text-purple-300/80">${s.k}</div>
                        <div class="text-xs font-semibold text-cyan-300 mt-0.5">${s.v}</div>
                    </div>
                `).join('');
            }

            card.classList.remove('opacity-0', 'pointer-events-none', 'translate-y-2', 'sheet-hidden');
            card.classList.add('opacity-100', 'pointer-events-auto', 'translate-y-0', 'sheet-visible');

            const backdrop = document.getElementById('sheet-backdrop');
            if (backdrop) {
                backdrop.classList.remove('opacity-0', 'pointer-events-none');
                backdrop.classList.add('opacity-100', 'pointer-events-auto');
            }

            // 如果点击的是内部组件，自动打开机柜前门方便观察
            if ((item.id === 'gpu' || item.id === 'fan') && !state.doorOpen) {
                toggleDoor(true);
            }
        }

        function hideHardwareCard() {
            const card = document.getElementById('info-card');
            if (card) {
                card.classList.add('opacity-0', 'pointer-events-none', 'translate-y-2', 'sheet-hidden');
                card.classList.remove('opacity-100', 'pointer-events-auto', 'translate-y-0', 'sheet-visible');
            }

            const backdrop = document.getElementById('sheet-backdrop');
            if (backdrop) {
                backdrop.classList.add('opacity-0', 'pointer-events-none');
                backdrop.classList.remove('opacity-100', 'pointer-events-auto');
            }
        }

        /**
         * 切换前门开合状态
         */
        function toggleDoor(forceState) {
            state.doorOpen = typeof forceState === 'boolean' ? forceState : !state.doorOpen;
            const btn = document.getElementById('btn-door');
            if (btn) btn.classList.toggle('active', state.doorOpen);
        }

        /**
         * 切换爆炸拆解视图状态
         */
        function toggleExplode(forceState) {
            state.exploded = typeof forceState === 'boolean' ? forceState : !state.exploded;
            const btn = document.getElementById('btn-explode');
            if (btn) btn.classList.toggle('active', state.exploded);
            if (state.exploded && !state.doorOpen) {
                toggleDoor(true);
            }
        }

        /**
         * 切换 X 光透视模式
         */
        function applyXray() {
            wireframes.forEach(({ mesh, line }) => {
                line.visible = state.xray;
                if (!mesh.material || Array.isArray(mesh.material)) return;
                const mat = mesh.material;
                if (state.xray) {
                    if (!xrayOrigMaterials.has(mat)) {
                        xrayOrigMaterials.set(mat, {
                            opacity: mat.opacity,
                            transparent: mat.transparent,
                            depthWrite: mat.depthWrite
                        });
                    }
                    mat.transparent = true;
                    mat.opacity = 0.16;
                    mat.depthWrite = false;
                    mat.needsUpdate = true;
                } else {
                    const orig = xrayOrigMaterials.get(mat);
                    if (orig) {
                        mat.opacity = orig.opacity;
                        mat.transparent = orig.transparent;
                        mat.depthWrite = orig.depthWrite;
                        mat.needsUpdate = true;
                    }
                }
            });
            if (!state.xray) xrayOrigMaterials.clear();
        }

        function toggleXray(forceState) {
            state.xray = typeof forceState === 'boolean' ? forceState : !state.xray;
            const btn = document.getElementById('btn-xray');
            if (btn) btn.classList.toggle('active', state.xray);

            applyXray();
        }

        /**
         * 切换自动旋转状态
         */
        function toggleAutoRotate() {
            state.autoRotate = !state.autoRotate;
            if (controls) {
                controls.autoRotate = state.autoRotate;
            }
            const btn = document.getElementById('btn-autorotate');
            if (btn) {
                btn.classList.toggle('active', state.autoRotate);
            }
        }

        /**
         * 绑定所有 UI 按钮与手势/窗口事件
         */
        function bindEvents() {
            // 配置下拉切换事件
            const configSelector = document.getElementById('config-selector');
            if (configSelector) {
                configSelector.addEventListener('change', (e) => {
                    selectConfigByIndex(e.target.value);
                });
            }

            // 完整配置清单抽屉开关
            const specsDrawer = document.getElementById('specs-drawer');
            const toggleSpecsBtn = document.getElementById('toggle-specs-btn');
            const closeSpecsBtn = document.getElementById('close-specs-btn');
            let specsOpen = false;
            const setSpecsDrawer = (open) => {
                specsOpen = open;
                if (!specsDrawer) return;
                if (specsOpen) {
                    hideHardwareCard();
                    specsDrawer.classList.remove('opacity-0', 'pointer-events-none', 'translate-y-2');
                    specsDrawer.classList.add('opacity-100', 'pointer-events-auto', 'translate-y-0');
                } else {
                    specsDrawer.classList.add('opacity-0', 'pointer-events-none', 'translate-y-2');
                    specsDrawer.classList.remove('opacity-100', 'pointer-events-auto', 'translate-y-0');
                }
            };
            if (toggleSpecsBtn) {
                toggleSpecsBtn.addEventListener('click', () => setSpecsDrawer(!specsOpen));
            }
            if (closeSpecsBtn) {
                closeSpecsBtn.addEventListener('click', () => setSpecsDrawer(false));
            }

            // 视角预设按钮
            document.querySelectorAll('.view-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    document.querySelectorAll('.view-btn').forEach(b => b.classList.remove('active'));
                    btn.classList.add('active');
                    const preset = getCameraPreset(btn.dataset.view);
                    if (preset) {
                        state.targetCamPos.copy(preset.pos);
                        state.targetLookAt.copy(preset.target);
                        state.cameraAnimating = true;
                        if (btn.dataset.view === 'gpu' && !state.doorOpen) {
                            toggleDoor(true);
                        }
                    }
                });
            });

            // 功能开关按钮
            const btnDoor = document.getElementById('btn-door');
            const btnExplode = document.getElementById('btn-explode');
            const btnXray = document.getElementById('btn-xray');
            const btnAutoRotate = document.getElementById('btn-autorotate');
            if (btnDoor) btnDoor.addEventListener('click', () => toggleDoor());
            if (btnExplode) btnExplode.addEventListener('click', () => toggleExplode());
            if (btnXray) btnXray.addEventListener('click', () => toggleXray());
            if (btnAutoRotate) btnAutoRotate.addEventListener('click', () => toggleAutoRotate());

            // 关闭信息弹窗（按钮及手机端空白遮罩点击）
            const closeCardBtn = document.getElementById('close-card-btn');
            if (closeCardBtn) closeCardBtn.addEventListener('click', hideHardwareCard);
            const backdrop = document.getElementById('sheet-backdrop');
            if (backdrop) {
                backdrop.addEventListener('click', hideHardwareCard);
            }

            // 折叠/展开底部控制面板（方便手机全屏欣赏）
            let panelVisible = true;
            const togglePanelBtn = document.getElementById('toggle-panel-btn');
            if (togglePanelBtn) {
                togglePanelBtn.addEventListener('click', () => {
                    panelVisible = !panelVisible;
                    const panel = document.getElementById('control-panel');
                    const txt = document.getElementById('toggle-panel-text');
                    const txtMobile = document.getElementById('toggle-panel-text-mobile');
                    if (panel) {
                        if (panelVisible) {
                            panel.classList.remove('translate-y-full', 'opacity-0', 'pointer-events-none');
                        } else {
                            panel.classList.add('translate-y-full', 'opacity-0', 'pointer-events-none');
                        }
                    }
                    if (txt) txt.textContent = panelVisible ? t('dv_hide_panel') : t('dv_show_panel');
                    if (txtMobile) txtMobile.textContent = panelVisible ? t('dv_collapse') : t('dv_expand');
                });
            }

            // 算力负载滑块
            const slider = document.getElementById('load-slider');
            if (slider) {
                slider.addEventListener('input', (e) => {
                    const val = parseInt(e.target.value, 10);
                    state.load = val / 100;

                    const label = document.getElementById('load-label');
                    if (label) {
                        if (window.innerWidth <= 768) {
                            label.textContent = `${val}%`;
                        } else if (val <= 25) {
                            label.textContent = `${val}% ` + t('dv_load_idle');
                        } else if (val <= 65) {
                            label.textContent = `${val}% ` + t('dv_load_balanced');
                        } else if (val < 95) {
                            label.textContent = `${val}% ` + t('dv_load_high');
                        } else {
                            label.textContent = `${val}% ` + t('dv_load_max');
                        }
                    }
                    syncConfigUI();
                });
            }

            // 响应式窗口大小与横竖屏旋转调整
            window.addEventListener('resize', () => {
                const container = document.getElementById('canvas-container');
                if (container.clientWidth === 0 || container.clientHeight === 0) return;
                camera.aspect = container.clientWidth / container.clientHeight;
                camera.updateProjectionMatrix();
                renderer.setSize(container.clientWidth, container.clientHeight);
                renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth <= 768 ? 1.35 : 1.8));

                // 切换横竖屏时自动平滑适配当前激活的视角
                const activeViewBtn = document.querySelector('.view-btn.active');
                if (activeViewBtn) {
                    const preset = getCameraPreset(activeViewBtn.dataset.view);
                    state.targetCamPos.copy(preset.pos);
                    state.targetLookAt.copy(preset.target);
                    state.cameraAnimating = true;
                }
            });
        }

        /**
         * 更新 3D 锚点在屏幕上的 2D 投影坐标
         */
        function updateHotspots() {
            const container = document.getElementById('canvas-container');
            const w = container.clientWidth;
            const h = container.clientHeight;

            hotspotAnchors.forEach((anchor, idx) => {
                const el = hotspotElements[idx];
                const worldPos = anchor.clone();

                // 跟随爆炸视图偏移锚点位置
                if (idx === 0) worldPos.z += state.explodeProgress * 0.65;
                if (idx === 1) worldPos.z += state.explodeProgress * 1.15;
                if (idx === 2) worldPos.z -= state.explodeProgress * 0.75;

                worldPos.project(camera);

                // 判断是否在相机前方
                if (worldPos.z > 1) {
                    el.style.opacity = '0';
                    el.style.pointerEvents = 'none';
                } else {
                    const x = (worldPos.x * 0.5 + 0.5) * w;
                    const y = (-worldPos.y * 0.5 + 0.5) * h;
                    el.style.left = `${x}px`;
                    el.style.top = `${y}px`;
                    el.style.opacity = '1';
                    el.style.pointerEvents = 'auto';
                }
            });
        }

        /**
         * 主动画循环
         */
        var clock = new THREE.Clock();
        function animate() {
            requestAnimationFrame(animate);
            var page = document.getElementById('page-device');
            if (page && page.classList.contains('hidden')) return;
            const delta = clock.getDelta();
            const elapsed = clock.getElapsedTime();

            // 1. 视角平滑过渡动画
            if (state.cameraAnimating) {
                camera.position.lerp(state.targetCamPos, 0.08);
                controls.target.lerp(state.targetLookAt, 0.08);
                if (camera.position.distanceTo(state.targetCamPos) < 0.02) {
                    state.cameraAnimating = false;
                }
            }

            // 2. 机柜前门平滑开合动画
            const targetDoorAngle = state.doorOpen ? Math.PI * 0.62 : 0;
            state.doorAngle += (targetDoorAngle - state.doorAngle) * 0.12;
            if (doorPivot) {
                doorPivot.rotation.y = state.doorAngle;
            }

            // 3. 爆炸拆解视图平滑过渡
            const targetExplode = state.exploded ? 1.0 : 0.0;
            state.explodeProgress += (targetExplode - state.explodeProgress) * 0.1;
            if (sidePanelsGroup && gpuDrawerGroup && backCableGroup) {
                const cfg = SERVER_CONFIGS[state.selectedIndex] || SERVER_CONFIGS[0];
                const spec = ARCHETYPE_SPECS[cfg.archetype] || ARCHETYPE_SPECS.workstation_compact;
                const halfW = spec.rackW / 2 + 0.01;
                const leftP = sidePanelsGroup.getObjectByName('leftPanel');
                const rightP = sidePanelsGroup.getObjectByName('rightPanel');
                if (leftP) leftP.position.x = -halfW - state.explodeProgress * 0.65;
                if (rightP) rightP.position.x = halfW + state.explodeProgress * 0.65;

                const fanWall = gpuDrawerGroup.getObjectByName('fanWall');
                const gpuCore = gpuDrawerGroup.getObjectByName('gpuCore');
                if (fanWall) fanWall.position.z = state.explodeProgress * 0.95;
                if (gpuCore) gpuCore.position.z = state.explodeProgress * 0.52;

                backCableGroup.position.z = -state.explodeProgress * 0.68;
            }

            // 4. 风扇随算力负载高速旋转
            const fanSpeed = (3.5 + state.load * 22.0) * delta;
            fans.forEach((fan, idx) => {
                fan.rotation.z += (idx % 2 === 0 ? fanSpeed : -fanSpeed);
            });

            // 5. 状态指示灯脉冲呼吸
            const blinkSpeed = 2.0 + state.load * 8.0;
            statusLeds.forEach(item => {
                const intensity = 0.45 + 0.55 * Math.sin(elapsed * blinkSpeed + item.phase);
                item.mesh.scale.setScalar(0.85 + intensity * 0.25);
            });

            // 6. 地面光纤数据流脉冲动画
            const streamSpeed = 0.2 + state.load * 0.85;
            dataStreams.forEach(ds => {
                ds.progress = (ds.progress + delta * streamSpeed) % 1;
                const pt = ds.curve.getPointAt(ds.progress);
                ds.mesh.position.copy(pt);
            });

            // 7. 内部紫光强度随负载变化
            const coreLight = scene.getObjectByName('coreInternalLight');
            if (coreLight) {
                coreLight.intensity = 1.2 + state.load * 2.2 + Math.sin(elapsed * 4) * 0.2;
            }

            controls.update();
            updateHotspots();
            renderer.render(scene, camera);
        }



        function renderModelTabs(){
            const nav=document.getElementById('model-tabs'); if(!nav)return;
            nav.innerHTML=SERVER_CONFIGS.map((cfg,i)=>`<button class="model-tab ${i===state.selectedIndex?'active':''}" data-model-index="${i}">${String(i+1).padStart(2,'0')} · ${cfg.budget}</button>`).join('');
            nav.querySelectorAll('[data-model-index]').forEach(btn=>btn.addEventListener('click',()=>selectConfigByIndex(Number(btn.dataset.modelIndex))));
            const active=nav.querySelector('.model-tab.active'); if(active && active.scrollIntoView) active.scrollIntoView({block:'nearest',inline:'nearest'});
        }
        function initModelTabsDrag(){
            const nav=document.getElementById('model-tabs'); if(!nav)return;
            let isDown=false, startX=0, startY=0, startScroll=0, moved=false;
            nav.addEventListener('pointerdown',(e)=>{
                if(e.pointerType==='touch')return;
                isDown=true; moved=false;
                startX=e.clientX; startY=e.clientY;
                startScroll=nav.scrollLeft;
                nav.classList.add('dragging');
            });
            document.addEventListener('pointermove',(e)=>{
                if(!isDown)return;
                const dx=e.clientX-startX, dy=e.clientY-startY;
                if(Math.abs(dx)>8 || Math.abs(dy)>8)moved=true;
                if(moved)nav.scrollLeft=startScroll-dx;
            });
            const endDrag=()=>{
                if(!isDown)return;
                isDown=false; nav.classList.remove('dragging');
            };
            document.addEventListener('pointerup',endDrag);
            document.addEventListener('pointercancel',endDrag);
            nav.addEventListener('click',(e)=>{
                if(moved){e.stopPropagation();e.preventDefault();moved=false;}
            },true);
        }
        function formatNryAmount(v){
            if(!isFinite(v) || v <= 0) return '--';
            return Number(v.toFixed(6)).toLocaleString('en-US', { maximumFractionDigits: 6 });
        }

        // 将当前所选档位的美元价格实时折算成 NRY，写入购买栏
        function updatePurchaseNry(){
            const el = document.getElementById('purchase-nry');
            if(!el) return;
            const cfg = SERVER_CONFIGS[state.selectedIndex] || SERVER_CONFIGS[0];
            const nryPrice = parseFloat(window.currentPrices && window.currentPrices.NRY) || 0;
            if(nryPrice <= 0){ el.textContent = '≈ -- NRY'; return; }
            el.textContent = '≈ ' + formatNryAmount(cfg.price / nryPrice) + ' NRY';
        }

        // 单一下单入口：用 NRY 购买当前档位服务器（后端业务类型 =「购买服务器」）
        async function buyServer(){
            if(!localStorage.getItem('fbs_address')){ alert('请先连接钱包'); return; }
            const cfg = SERVER_CONFIGS[state.selectedIndex] || SERVER_CONFIGS[0];
            const nryPrice = parseFloat(window.currentPrices && window.currentPrices.NRY) || 0;
            if(nryPrice <= 0){ alert('NRY 价格加载中，请稍后重试'); return; }
            const nryAmount = cfg.price / nryPrice;
            const bal = parseFloat(window.userBalances && window.userBalances.NRY) || 0;
            if(bal < nryAmount){
                alert('NRY 余额不足\n\n需支付：' + nryAmount.toFixed(6) + ' NRY\n可用余额：' + bal.toFixed(6) + ' NRY\n\n请先充值');
                return;
            }
            const remark = cfg.formLabel + ' | ' + cfg.gpu + ' | ' + cfg.budget + ' | ' + nryAmount.toFixed(6) + ' NRY';
            if (typeof window.executeSignatureAction === 'function') {
                await window.executeSignatureAction('购买服务器', nryAmount.toFixed(6), 'NRY', 'record_transaction', { remark });
            } else {
                alert('下单模块未就绪，请刷新页面后重试');
            }
        }

        function bindBuyButton(){
            const btn = document.getElementById('buy-server-btn');
            if(btn) btn.addEventListener('click', buyServer);
        }

        window.initDeviceView = function () {
            if (initialized) return;
            initialized = true;
            init();
            bindBuyButton();
            renderModelTabs();
            initModelTabsDrag();
            updatePurchaseNry();
            document.getElementById('purchase-price').textContent = SERVER_CONFIGS[state.selectedIndex].budget;
            setInterval(updatePurchaseNry, 2000);
            animate();
        };

        window.addEventListener('onLanguageChanged', function () {
            if (!initialized) return;
            syncConfigUI();
            renderModelTabs();
            updatePurchaseNry();
        });

})();
