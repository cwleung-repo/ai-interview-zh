VIZ_SUB = {
    "attention": "改 d_k、温度与掩码，点任意一行看该行的权重分布。",
    "kv": "改上下文与并发，算 KV 缓存吃掉的显存。",
    "roofline": "改 batch 与上下文，看 token/s 被带宽还是算力卡住。",
    "sampling": "改温度与 top-p，看概率质量怎样被截断。",
    "retrieval": "改 top-k 与混合检索，看 recall@k 的上界。",
    "agent": "关掉检索、工具或校验，看成功率和延迟怎么塌。",
    "grpo": "重采样一组回答，看组均值、std 与优势。",
    "dpo": "改 β 与偏好 margin，看 DPO loss 与梯度。",
    "lora": "改秩 r 与适配投影，看可训练参数与 7B 的比例。",
    "eval": "改样本数与准确率，看 95% 置信区间有多宽。",
    "latency": "改网络、ASR、LLM、TTS，看语音延迟预算。",
    "capacity": "改副本数与单请求延迟，看理论 QPS。",
    "guard": "改层数与单层拦截率，看组合漏过率。",
    "lru": "改缓存容量，看命中率的收益递减。",
    "rate": "改补充速率与桶容量，看令牌桶的突发。",
    "complexity": "改 n，对比 n log n 与 n² 的操作数。",
    "quant": "改上下文，看不同精度下的权重 + KV 显存。",
    "scaling": "改参数量，看 scaling law 的示意 loss。",
    "rope": "改维度与 θ，看 RoPE 频率的衰减。",
    "tokenizer": "改 merge 次数，看词表大小与压缩率。",
    "memory": "改参数量与 batch，对比全量、LoRA、QLoRA 显存。",
    "rlhf": "改 β 与 KL，看奖励—KL 目标怎么取舍。",
    "vision": "改图像边长，看视觉 token 怎么涨。",
    "chunk": "改块大小与重叠，看边界切断风险。",
    "spec": "改接受率与草稿长度，看投机解码加速比。",
    "batching": "改 batch，看吞吐与延迟的折中。",
    "forget": "改微调步数，看旧任务保留率。",
    "cost": "改上下文，比较不同规模模型的相对成本。",
    "probe": "拖动扫描线，点每个标签看它在结论图里的位置。",
}

PROBE = {
    "t5q4", "t5q6", "t5q8", "t5q9", "t3q11",
    "t6q0", "t4q6", "t4q8",
    "t6q3", "t6q4", "t6q8", "t8q2", "t8q4", "t8q6",
    "t9q0", "t9q3", "t9q4", "t9q8", "t9q11",
    "t7q2", "t7q3", "t7q4", "t7q7",
    "t1q12", "t1q14", "t2q1", "t2q3", "t2q5", "t3q1", "t3q4", "t3q9", "t3q10",
    "t0q7", "t0q11", "t1q0", "t1q1", "t1q3", "t1q5", "t1q7", "t1q8", "t1q9",
    "t0q0", "t0q1", "t0q2", "t0q3", "t0q4", "t0q5", "t0q6", "t0q8", "t0q9", "t0q10", "t0q12", "t0q13", "t0q14", "t0q15", "t4q3",
    "t1q2", "t1q4", "t1q6", "t1q10", "t1q11",
    "t3q0", "t3q6", "t3q8",
    "t4q0", "t4q1", "t4q2", "t4q4", "t4q5", "t4q7", "t4q9", "t4q10", "t4q11",
    "t2q0", "t2q7", "t5q0", "t5q2", "t5q5",
    "t6q7", "t6q9",
    "t7q0", "t7q5", "t7q8",
    "t8q5", "t8q8",
    "t9q5", "t9q6", "t9q9", "t9q1", "t8q1", "t2q2", "t9q7",
    "t2q4", "t9q10", "t6q5", "t8q3", "t3q2", "t5q7", "t6q6", "t1q13", "t2q6", "t3q3", "t7q6", "t9q2", "t2q8", "t3q5", "t5q1", "t8q7", "t2q10", "t7q9", "t2q9", "t6q1", "t2q11", "t3q7", "t8q0", "t6q2", "t5q3", "t7q1", "t8q9",
}

OVERRIDES = {
    "t0q5": "tokenizer", "t0q6": "rope", "t0q7": "rope", "t0q8": "scaling", "t0q10": "rlhf", "t0q11": "sampling", "t0q15": "forward",
    "t1q1": "batching", "t1q13": "serving_latency", "t1q3": "spec", "t1q5": "quant", "t1q7": "quant", "t1q8": "serving_latency", "t1q11": "cost", "t1q12": "serving_latency", "t1q14": "serving_latency", "t1q2": "kv",
    "t2q0": "chunk", "t2q9": "chunk", "t2q7": "retrieval",
    "t4q0": "rlhf", "t4q2": "grpo", "t4q3": "lora", "t4q4": "memory", "t4q5": "lora", "t4q6": "forget", "t4q7": "cost", "t4q8": "memory", "t4q9": "grpo", "t4q10": "rlhf", "t4q11": "distill",
    "t5q6": "obs", "t6q5": "agent", "t6q7": "attention", "t6q8": "eval", "t6q4": "rlhf",
    "t7q0": "vision", "t7q1": "vision", "t7q9": "retrieval",
    "t8q0": "retrieval", "t8q1": "agent", "t8q2": "agent", "t8q3": "retrieval", "t8q4": "guard", "t8q5": "agent", "t8q6": "retrieval", "t8q7": "latency", "t8q8": "capacity", "t8q9": "capacity",
    "t9q0": "attention", "t9q1": "attention", "t9q2": "kv", "t9q3": "tokenizer", "t9q4": "sampling", "t9q5": "lru", "t9q6": "rate", "t9q7": "batching", "t9q8": "stream", "t9q9": "chunk", "t9q10": "retrieval", "t9q11": "agent",
    "t3q6": "retrieval", "t3q7": "retrieval", "t3q9": "agent", "t3q11": "agent",
}


def viz_kind(q):
    if q.id in PROBE:
        return "custom"
    if q.id in OVERRIDES:
        return OVERRIDES[q.id]
    text = q.text.lower()
    if q.topic_id == "t0":
        if "kv" in text or "mqa" in text or "gqa" in text or "mla" in text:
            return "kv"
        if "采样" in text or "解码" in text:
            return "sampling"
        return "attention"
    return {
        "t1": "latency" if ("t tft" in text or "延迟" in text or "成本" in text) else "roofline",
        "t2": "retrieval",
        "t3": "agent",
        "t4": "dpo",
        "t5": "eval",
        "t6": "guard",
        "t7": "latency",
        "t8": "capacity",
        "t9": "complexity",
    }.get(q.topic_id, "attention")
