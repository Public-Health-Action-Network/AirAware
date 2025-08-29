<?php
/*
    PHAN AirAware Widget 
    Copyright (C) 2025 Public Health Action Network
    Author: Tarz L

    This program is free software: you can redistribute it and/or modify
    it under the terms of the GNU General Public License as published by
    the Free Software Foundation, either version 3 of the License, or
    (at your option) any later version.

    This program is distributed in the hope that it will be useful,
    but WITHOUT ANY WARRANTY; without even the implied warranty of
    MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
    GNU General Public License for more details.

    You should have received a copy of the GNU General Public License
    along with this program.  If not, see <https://www.gnu.org/licenses/>.
*/


// Set content type to JSON
header('Content-Type: application/json');

//Functions
function getUserIP()
{
    // Get real visitor IP behind CloudFlare network
    if (isset($_SERVER["HTTP_CF_CONNECTING_IP"])) {
              $_SERVER['REMOTE_ADDR'] = $_SERVER["HTTP_CF_CONNECTING_IP"];
              $_SERVER['HTTP_CLIENT_IP'] = $_SERVER["HTTP_CF_CONNECTING_IP"];
    }
    $client  = @$_SERVER['HTTP_CLIENT_IP'];
    $forward = @$_SERVER['HTTP_X_FORWARDED_FOR'];
    $remote  = $_SERVER['REMOTE_ADDR'];

    if(filter_var($client, FILTER_VALIDATE_IP))
    {        $ip = $client;    }
    elseif(filter_var($forward, FILTER_VALIDATE_IP))
    {        $ip = $forward;    }
    else
    {        $ip = $remote;    }

    return $ip;
}

$user_ip = getUserIP();

//Get config tokens & urls - note that $user_ip is passed into the IP string from the IP url. 
$config = include(__DIR__ . '/phan_airaware_config.php');
$typeTokens = $config['tokens'];
$typeUrls = $config['urls'];


// Check if the 'type' parameter is provided
if (!isset($_GET['type']) || empty($_GET['type'])) {
    http_response_code(400);
    echo json_encode(['error' => 'The "type" parameter is required.']);
    exit;
}
else
{ // Get the type parameter
    $type = $_GET['type'];
}

//Check to make sure URLs and tokens are set based on an available type
if (!isset($typeUrls[$type]) || !isset($typeTokens[$type])) {
    http_response_code(400);
    echo json_encode(['error' => 'Unsupported or missing type. Check configuration and "type" variable. Available types are: ' . implode(', ', array_keys($typeUrls))]);
    exit;
}

// Validate the 'type' parameter
//if (!array_key_exists($type, $typeUrls)) {
//    echo json_encode([
//        'error' => true,
//        'message' => 'Invalid type. Available types are: ' . implode(', ', array_keys($typeUrls))
//    ]);
//    exit;
//}

// Use the provided 'url' parameter if available, otherwise use the predefined URL for the type. 
// This is for an ability to pull frrm varying wastewater sites
$baseUrl = isset($_GET['url']) && !empty($_GET['url']) ? $_GET['url'] : $typeUrls[$type];

// Append the token to the base URL - this is not the best way of doing this and there will be likely be future updates to how this is handled
// As we'll be adding as many service options as possible. 
// For now this avoids having to track the varying get parameters for every url (key, token, apikey, etc)
// The final argument is the api key from whichever service
$token = $typeTokens[$type];
$url = $baseUrl . $token;

// Validate the URL to ensure it is well-formed
if (!filter_var($url, FILTER_VALIDATE_URL)) {
    echo json_encode([
        'error' => 'Invalid URL format.'
    ]);
    exit;
}

try {
    // Fetch data from the URL
    $response = file_get_contents($url);

    // Check if the response is valid
    if ($response === FALSE) {
        throw new Exception('Unable to fetch data from the remote URL. ' . $url);
    }

    // Output the response as JSON
    echo $response;

} catch (Exception $e) {
    // Handle errors gracefully
    echo json_encode([
        'error' => $e->getMessage()
    ]);
}