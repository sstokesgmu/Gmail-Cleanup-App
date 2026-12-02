export function parseIndices(input, totalItems){
  if(!Number.isInteger(totalItems) || totalItems < 0){
    throw new Error("Invalid item count.");
  }

  if(typeof input !== "string" || input.trim() === "")
    throw new Error("Selection cannot be empty");

  input = input.trim().toLowerCase();

  if(input === "all") {
    return Array.from(
      { length: totalItems },
      (_, index) => index,
    );
  }

  const indices = new Set();
  const selections = input.split(",");

  for (const selection of selections){
    const value = selection.trim();
    
    // Validate input format 
    if(!/^\d+(\s*-\s*\d+)?$/.test(value)){
      throw new Error(`Invalid selection" ${value}`);
    }
  
    const [start, end  = start] = value.split("-").map(Number);

    // Validate range 
    if(start < 0 || end >= totalItems || start > end) {
      throw new Error(`Invalid range: ${value}`);
    } 

    //Add each index in the range 
    for(let i = start; i <= end; i++){
      indices.add(i);
    }
  }

  return [...indices].sort((a,b) => a - b);
}
