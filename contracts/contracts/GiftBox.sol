// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title GiftBox — Time-locked USDC gifts with personal messages
contract GiftBox {
    struct Gift {
        address from;
        address to;
        uint256 amount;
        string message;
        string occasion;
        uint256 unlockAt;
        bool claimed;
        uint256 createdAt;
    }

    Gift[] public gifts;
    mapping(address => uint256[]) public sent;
    mapping(address => uint256[]) public received;
    uint256 public totalGifts;

    event GiftSent(uint256 indexed id, address from, address to, uint256 amount, uint256 unlockAt);
    event GiftClaimed(uint256 indexed id, address to, uint256 amount);

    function sendGift(
        address to,
        string calldata message,
        string calldata occasion,
        uint256 unlockAt
    ) external payable returns (uint256) {
        require(msg.value > 0, "Need USDC");
        require(to != address(0) && to != msg.sender, "Invalid recipient");
        require(unlockAt >= block.timestamp, "Unlock in future or now");
        uint256 id = gifts.length;
        gifts.push(Gift(msg.sender, to, msg.value, message, occasion, unlockAt, false, block.timestamp));
        sent[msg.sender].push(id);
        received[to].push(id);
        totalGifts++;
        emit GiftSent(id, msg.sender, to, msg.value, unlockAt);
        return id;
    }

    function claim(uint256 id) external {
        Gift storage g = gifts[id];
        require(g.to == msg.sender, "Not recipient");
        require(!g.claimed, "Already claimed");
        require(block.timestamp >= g.unlockAt, "Locked");
        g.claimed = true;
        (bool ok,) = msg.sender.call{value: g.amount}("");
        require(ok, "Transfer failed");
        emit GiftClaimed(id, msg.sender, g.amount);
    }

    function getGift(uint256 id) external view returns (
        address from, address to, uint256 amount, string memory message,
        string memory occasion, uint256 unlockAt, bool claimed, uint256 createdAt
    ) {
        Gift storage g = gifts[id];
        require(g.from == msg.sender || g.to == msg.sender, "Not your gift");
        return (g.from, g.to, g.amount, g.message, g.occasion, g.unlockAt, g.claimed, g.createdAt);
    }

    function peekGift(uint256 id) external view returns (
        address from, address to, uint256 amount, string memory occasion,
        uint256 unlockAt, bool claimed, uint256 createdAt
    ) {
        Gift storage g = gifts[id];
        return (g.from, g.to, g.amount, g.occasion, g.unlockAt, g.claimed, g.createdAt);
    }

    function getSentIds() external view returns (uint256[] memory) { return sent[msg.sender]; }
    function getReceivedIds() external view returns (uint256[] memory) { return received[msg.sender]; }
    function total() external view returns (uint256) { return gifts.length; }
}
