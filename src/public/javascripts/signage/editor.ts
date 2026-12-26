declare const sigId:string;
interface EditorContent {duration:number;type:string;url:string;group:string;disable:boolean;repeat?:number;onlyOnce?:boolean}
interface SignEditorScope extends angular.IScope {name:string;contents:EditorContent[];news:{txt:string}[];competitions:(CompetitionSummary & {name:string})[];leagues:string[];addContents(number:number):void;movieExist(url:string):void;select(index:number):void;addRanking(number:number,league:string):Promise<void>;removeContents(number:number):void;addNews(number:number):void;removeNews(number:number):void;go(path:string):void;iframeUrl(url:string):string;durationShow(content:EditorContent):boolean;refresh():void;saveAs():void;save():void}
// register the directive with your app module
var app = angular.module('SignEditor', ['ngTouch','ngAnimate', 'ui.bootstrap', 'pascalprecht.translate', 'ngCookies']);

// function referenced by the drop target
app.controller('SignEditorController', ['$scope', '$uibModal', '$log', '$http', '$translate', function ($scope: SignEditorScope, $uibModal: angular.ui.bootstrap.IModalService, $log: angular.ILogService, $http: angular.IHttpService, $translate: angular.translate.ITranslateService) {

    let i18n_update="",i18n_update_mes="",i18n_create="",i18n_create_mes="",i18n_sameName="",i18n_sameName_mes="";
    $translate('signage.editor.alert.update').then(function (val) {
        i18n_update = val;
    }, function (translationId) {
        // = translationId;
    });
    $translate('signage.editor.alert.update_mes').then(function (val) {
        i18n_update_mes = val;
    }, function (translationId) {
        // = translationId;
    });
    $translate('signage.editor.alert.create').then(function (val) {
        i18n_create = val;
    }, function (translationId) {
        // = translationId;
    });
    $translate('signage.editor.alert.create_mes').then(function (val) {
        i18n_create_mes = val;
    }, function (translationId) {
        // = translationId;
    });
    $translate('signage.editor.alert.sameName').then(function (val) {
        i18n_sameName = val;
    }, function (translationId) {
        // = translationId;
    });
    $translate('signage.editor.alert.sameName_mes').then(function (val) {
        i18n_sameName_mes = val;
    }, function (translationId) {
        // = translationId;
    });


    $scope.name = "Awesome Testbana";
    $scope.contents = [];
    $scope.news = [];
    let original_name = $scope.name;

    $http.get<SignEditorScope["competitions"]>("/api/competitions").then(function (response) {
        $scope.competitions = response.data;
        console.log($scope.competitions);

    }, function (response: BrowserHttpError) {
        console.log("Error: " + response.statusText);
    });

    $http.get<string[]>("/api/teams/leagues").then(function (response) {
        $scope.leagues = response.data
        console.log($scope.leagues)
    });

    if (sigId) {
        $http.get<{name:string;content:EditorContent[];news:string[]}>("/api/signage/" + sigId).then(function (response) {
            $scope.name = response.data.name;
            original_name = $scope.name;
            $scope.contents = response.data.content;
            console.log($scope.contents)
            $scope.news = [];
            for(let i in response.data.news){
                var tmp = {
                    txt: response.data.news[i]
                }
                $scope.news.push(tmp);
            }
            //$scope.$apply();

        }, function (response: BrowserHttpError) {
            console.log("Error: " + response.statusText);
        });
    } else {
        
    }

    
    $scope.addContents = function (number){
        var content = {
            duration : 0,
            type : "",
            url : "",
            group: "0",
            disable: false,
            repeat: 1,
            onlyOnce: false
        }
        $scope.contents.splice(number,0,content);
    }

    $scope.movieExist = function(url){

    }

    $scope.select = function (index){

        if($scope.contents[index].type === 'iframe'){
            return;
        }

        if($scope.contents[index].type === 'img'){
            $http.get<string[]>("/api/signage/contentList/img").then(async function (response) {
                let list = response.data;
                let listSelect:Record<string,string> = {};
                for(let l of list){
                    listSelect[l] = l;
                }
                const { value: url } = await Swal.fire({
                    title: 'Select a image',
                    confirmButtonText: 'OK &rarr;',
                    input: 'select',
                    inputOptions: listSelect,
                    inputPlaceholder: 'Select a image',
                    showCancelButton: true,
                    inputValidator: (value) => {
                        return new Promise<string|null>((resolve) => {
                            if (value) {
                                resolve(null)
                            } else {
                                resolve('You need to select a image')
                            }
                        })
                    }
                })
                if(url){
                    $scope.contents[index].url = "/signage_content/" + encodeURIComponent(String(url));
                    $scope.$apply();
                }
            });
        }else if($scope.contents[index].type === 'movie'){
            $http.get<string[]>("/api/signage/contentList/mov").then(async function (response) {
                let list = response.data;
                let listSelect:Record<string,string> = {};
                for(let l of list){
                    listSelect[l] = l;
                }
                const { value: url } = await Swal.fire({
                    title: 'Select a movie',
                    confirmButtonText: 'OK &rarr;',
                    input: 'select',
                    inputOptions: listSelect,
                    inputPlaceholder: 'Select a movie',
                    showCancelButton: true,
                    inputValidator: (value) => {
                        return new Promise<string|null>((resolve) => {
                            if (value) {
                                resolve(null)
                            } else {
                                resolve('You need to select a movie')
                            }
                        })
                    }
                })
                if(url){
                    $scope.contents[index].url = "/signage_content/" + encodeURIComponent(String(url));
                    $scope.$apply();
                }
            });
        }
    }

    $scope.addRanking = async function (number,league){
        let competitionSelect:Record<string,string> = {};
        for(let c of $scope.competitions){
            competitionSelect[c._id] = c.name;
        }
        const { value: competition } = await Swal.fire({
            title: 'Select a competition',
            input: 'select',
            inputOptions: competitionSelect,
            inputPlaceholder: 'Select a competition',
            showCancelButton: true,
            inputValidator: (value) => {
                return new Promise<string|null>((resolve) => {
                    if (value) {
                        resolve(null)
                    } else {
                        resolve('You need to select a competition')
                    }
                })
            }
        })
        if(!competition) return;

        var content = {
            duration : -1,
            type : "iframe",
            url : `/signage/display/${competition}/score/${league}`,
            group: "0",
            disable: false
        }
        $scope.contents.splice(number,0,content);
        $scope.$apply();
    }
    
    $scope.removeContents = function (number){
        $scope.contents.splice(number,1);
    }
    
    $scope.addNews = function (number){
        var news = {
            txt: ""
        }
        $scope.news.splice(number,0,news);
    }
    
    $scope.removeNews = function (number){
        $scope.news.splice(number,1);
    }
    
    $scope.go = function (path) {
        window.location.href = path
    }

    $scope.iframeUrl = function (url){
        if($scope.competitions && $scope.competitions[0]){
            url = url.replace(':competition',$scope.competitions[0]._id);
        }
        console.log(url);
        return url;
    }

    $scope.durationShow = function (content){
        if(content.type == "movie"){
            content.duration = 0;
            return false;
        }
        if (content.url.match(/\/signage\/display\/:competition\/score/)) {
            content.duration = -1;
            return false;
        }
        return true;
    }
    
    $scope.refresh = function (){
        $http.post("/api/signage/" + sigId + "/refresh", undefined).then(function (response) {
                alert("OK");
                console.log(response.data);
        }, function (response: BrowserHttpError) {
            console.log(response);
            console.log("Error: " + response.statusText);
            alert(response.data.msg);
        });
    }

    $scope.saveAs = function () {
        if ($scope.name == original_name) {
            Swal.fire(
              i18n_sameName,
              i18n_sameName_mes,
              'error'
            )
            return;
        }
        var signage = {
            name: $scope.name,
            content : $scope.contents,
            news : saveNews()
        };
        $http.post<{id:string}>("/api/signage", signage).then(function (response) {
            Swal.fire(
              i18n_create,
              i18n_create_mes,
              'success'
            )
            console.log(response.data);
            window.location.replace("/signage/setting/editor/" + response.data.id)
        }, function (response: BrowserHttpError) {
            console.log(response);
            console.log("Error: " + response.statusText);
            alert(response.data.msg);
        });
        
    }
    
    function saveNews(){
        var ret=[]
        for(let i in $scope.news){
            ret.push($scope.news[i].txt);
        }
        return ret;
    }
    
    $scope.save = function () {
        var signage = {
            name: $scope.name,
            content : $scope.contents,
            news : saveNews()
        };

        console.log(signage);
        if (sigId) {
            $http.put("/api/signage/" + sigId, signage).then(function (response) {
                Swal.fire(
                  i18n_update,
                  i18n_update_mes,
                  'success'
                )
                console.log(response.data);
                //window.location.replace("/admin/" + competitionId + "/line/editor/" + response.data.id)
            }, function (response: BrowserHttpError) {
                console.log(response);
                console.log("Error: " + response.statusText);
                alert(response.data.msg);
            });
        } else {
            $http.post<{id:string}>("/api/signage", signage).then(function (response) {
                Swal.fire(
                  i18n_create,
                  i18n_create_mes,
                  'success'
                )
                console.log(response.data);
                window.location.replace("/signage/setting/editor/" + response.data.id)
            }, function (response: BrowserHttpError) {
                console.log(response);
                console.log("Error: " + response.statusText);
                alert(response.data.msg);
            });
        }
    }

}]);




// Type-only file boundary; the asset builder retains classic-script globals.
export {};
