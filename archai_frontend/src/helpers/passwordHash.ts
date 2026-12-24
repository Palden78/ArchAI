import { keccak_256 } from '@noble/hashes/sha3.js';


export async function hashPassword(password: string): Promise<string> {
    // Hash the password using keccak256
        
    //Convert string into UTF-8 bytes
    const passwordBytes = new TextEncoder().encode(password);

    //Hash the password bytes and return Uint8Array
    const hashedPasswordBytes = keccak_256(passwordBytes);

    //Convert byte array returned by keccak256 into hex string
    const hashedPassword = 
        //Convert to JS array each element is number representing a byte (0-255)
        Array.from(hashedPasswordBytes)
        //Convert each byte to hex representation 
        .map(b => b.toString(16).padStart(2, '0'))
        //Join all hex strings together with no separator
        .join('');
  
    return hashedPassword;
}