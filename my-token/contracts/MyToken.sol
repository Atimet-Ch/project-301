// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

contract MyToken is ERC20 {
    constructor(uint256 initialSupply) ERC20("Skibidi Coin", "SKB") {
        _mint(msg.sender, initialSupply * 10 ** decimals());
    }
}